"use server";

import type { Route } from "next";
import { redirect } from "next/navigation";

import type { Locale } from "@/i18n/config";
import {
  backupCodeSchema,
  emailSchema,
  fieldErrors,
  otpSignInSchema,
  resetSchema,
  signInIdSchema,
  signUpSchema,
  totpSchema,
} from "@/lib/auth/schemas";
import { parseLoginId } from "@/lib/auth/login-id";
import { safeNext } from "@/lib/auth/safe-next";
import { normalizePhoneIntl } from "@/lib/checkout/account";
import { localePath, toRoute } from "@/lib/routes";
import { auth, googleConfigured } from "@/server/auth";
import {
  apiErrorCode,
  authFailure,
  authHeaders,
  checkCaptcha,
  limitAuth,
  type AuthFormState,
} from "@/server/auth-actions";
import { db } from "@/server/db";

/**
 * Server action halaman `/auth/*` (PRD ACC-01). Pola: Zod → rate limit → `auth.api.*`
 * (cookie ditulis plugin `nextCookies`) → redirect. `redirect()` selalu di luar try/catch.
 */

function str(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
}

function withQuery(path: string, query: Record<string, string>): Route {
  const q = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== ""));
  const s = q.toString();
  return toRoute(s ? `${path}?${s}` : path);
}

function home(locale: Locale): string {
  return localePath(locale, "/account");
}

export async function signInPasswordAction(
  locale: Locale,
  next: string,
  _prev: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const raw = { login: str(form, "login"), password: str(form, "password") };
  const parsed = signInIdSchema.safeParse(raw);
  const values = { login: raw.login };
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values };
  const id = parseLoginId(parsed.data.login);
  if (!id) return { fields: { login: "auth.errors.loginInvalid" }, values };
  const limited = await limitAuth("sign-in", id.value, 10);
  if (limited) return { ...limited, values };
  const captcha = await checkCaptcha(form, values);
  if (captcha) return captcha;

  const email = await resolveLoginEmail(id);
  let twoFactor = false;
  try {
    const res = await auth.api.signInEmail({
      body: { email, password: parsed.data.password },
      headers: await authHeaders(locale),
    });
    twoFactor = "twoFactorRedirect" in res && Boolean(res.twoFactorRedirect);
  } catch (error) {
    if (apiErrorCode(error) === "EMAIL_NOT_VERIFIED") {
      // `sendOnSignIn` sudah mengirim OTP baru → lanjut ke halaman verifikasi.
      redirect(withQuery(localePath(locale, "/auth/verify"), { email, next }));
    }
    return authFailure(error, values);
  }
  const target = safeNext(next, home(locale));
  if (twoFactor) redirect(withQuery(localePath(locale, "/auth/two-factor"), { next: target }));
  redirect(toRoute(target));
}

/**
 * Nomor WA → email akun. Nomor tidak terdaftar / dipakai >1 akun → alamat yang pasti gagal,
 * sehingga respons sama dengan password salah (tidak membocorkan nomor terdaftar).
 */
async function resolveLoginEmail(id: { kind: "email" | "phone"; value: string }): Promise<string> {
  if (id.kind === "email") return id.value;
  const users = await db.user.findMany({
    where: { phone: id.value },
    select: { email: true },
    take: 2,
  });
  return users.length === 1 && users[0] ? users[0].email : "no-account@invalid.local";
}

export async function sendSignInOtpAction(
  locale: Locale,
  _prev: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const raw = { email: str(form, "email") };
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: raw };
  const limited = await limitAuth("otp-send", parsed.data.email, 5);
  if (limited) return { ...limited, values: raw };
  const captcha = await checkCaptcha(form, raw);
  if (captcha) return captcha;
  try {
    // Akun tidak terdaftar: Better Auth diam-diam tidak mengirim (anti enumerasi).
    await auth.api.sendVerificationOTP({
      body: { email: parsed.data.email, type: "sign-in" },
      headers: await authHeaders(locale),
    });
  } catch (error) {
    return authFailure(error, raw);
  }
  return { step: "otp", values: { email: parsed.data.email } };
}

export async function signInOtpAction(
  locale: Locale,
  next: string,
  _prev: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const raw = { email: str(form, "email"), otp: str(form, "otp") };
  const parsed = otpSignInSchema.safeParse(raw);
  const values = { email: raw.email };
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values, step: "otp" };
  const limited = await limitAuth("otp-verify", parsed.data.email, 10);
  if (limited) return { ...limited, values, step: "otp" };

  let twoFactor = false;
  try {
    const res = await auth.api.signInEmailOTP({
      body: { email: parsed.data.email, otp: parsed.data.otp },
      headers: await authHeaders(locale),
    });
    twoFactor = "twoFactorRedirect" in res && Boolean(res.twoFactorRedirect);
  } catch (error) {
    return { ...authFailure(error, values), step: "otp" };
  }
  const target = safeNext(next, home(locale));
  if (twoFactor) redirect(withQuery(localePath(locale, "/auth/two-factor"), { next: target }));
  redirect(toRoute(target));
}

export async function signUpAction(
  locale: Locale,
  next: string,
  _prev: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const raw = {
    name: str(form, "name"),
    email: str(form, "email"),
    password: str(form, "password"),
    confirm: str(form, "confirm"),
    agree: str(form, "agree"),
  };
  const cc = str(form, "cc") || "62";
  const values = { name: raw.name, email: raw.email, phone: str(form, "phone"), cc };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values };
  const phone = normalizePhoneIntl(cc, values.phone);
  if (!phone) {
    return {
      fields: { phone: values.phone.trim() ? "auth.errors.phoneInvalid" : "auth.errors.required" },
      values,
    };
  }
  const limited = await limitAuth("sign-up", parsed.data.email, 5);
  if (limited) return { ...limited, values };
  const captcha = await checkCaptcha(form, values);
  if (captcha) return captcha;
  const phoneTaken = await db.user.findFirst({
    where: { phone, email: { not: parsed.data.email } },
    select: { id: true },
  });
  if (phoneTaken) return { fields: { phone: "auth.errors.phoneTaken" }, values };
  try {
    // Email sudah terdaftar: Better Auth membalas sukses semu (anti enumerasi), OTP tidak
    // dikirim. Pengguna diarahkan ke verifikasi yang sama → tidak membocorkan status akun.
    const res = await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        locale,
      },
      headers: await authHeaders(locale),
    });
    // Akun baru (belum terverifikasi & tanpa nomor) → simpan nomor WA. Akun lama tidak disentuh.
    const userId = (res as { user?: { id?: string } } | null)?.user?.id;
    if (userId) {
      await db.user.updateMany({
        where: { id: userId, emailVerified: false, phone: "" },
        data: { phone },
      });
    }
  } catch (error) {
    if (apiErrorCode(error)?.startsWith("USER_ALREADY_EXISTS")) {
      redirect(withQuery(localePath(locale, "/auth/verify"), { email: parsed.data.email, next }));
    }
    return authFailure(error, values);
  }
  redirect(withQuery(localePath(locale, "/auth/verify"), { email: parsed.data.email, next }));
}

export async function verifyEmailAction(
  locale: Locale,
  email: string,
  next: string,
  _prev: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const parsed = otpSignInSchema.safeParse({ email, otp: str(form, "otp") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  const limited = await limitAuth("verify", parsed.data.email, 10);
  if (limited) return limited;
  try {
    await auth.api.verifyEmailOTP({
      body: { email: parsed.data.email, otp: parsed.data.otp },
      headers: await authHeaders(locale),
    });
  } catch (error) {
    return authFailure(error);
  }
  // `autoSignInAfterVerification` membuat sesi. Akun ber-2FA belum mungkin (baru dibuat).
  redirect(toRoute(safeNext(next, home(locale))));
}

export async function resendVerificationAction(
  locale: Locale,
  email: string,
  _prev: AuthFormState,
  _form: FormData,
): Promise<AuthFormState> {
  const parsed = emailSchema.safeParse({ email });
  if (!parsed.success) return { error: "auth.verify.missingEmail" };
  const limited = await limitAuth("otp-send", parsed.data.email, 5);
  if (limited) return limited;
  try {
    await auth.api.sendVerificationOTP({
      body: { email: parsed.data.email, type: "email-verification" },
      headers: await authHeaders(locale),
    });
  } catch (error) {
    return authFailure(error);
  }
  return { notice: "auth.verify.resent" };
}

export async function forgotPasswordAction(
  locale: Locale,
  _prev: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const raw = { email: str(form, "email") };
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values: raw };
  const limited = await limitAuth("forgot", parsed.data.email, 5);
  if (limited) return { ...limited, values: raw };
  const captcha = await checkCaptcha(form, raw);
  if (captcha) return captcha;
  try {
    await auth.api.forgetPasswordEmailOTP({
      body: { email: parsed.data.email },
      headers: await authHeaders(locale),
    });
  } catch (error) {
    return authFailure(error, raw);
  }
  redirect(withQuery(localePath(locale, "/auth/reset"), { email: parsed.data.email }));
}

export async function resetPasswordAction(
  locale: Locale,
  email: string,
  _prev: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const parsed = resetSchema.safeParse({
    email,
    otp: str(form, "otp"),
    password: str(form, "password"),
    confirm: str(form, "confirm"),
  });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  const limited = await limitAuth("reset", parsed.data.email, 10);
  if (limited) return limited;
  try {
    await auth.api.resetPasswordEmailOTP({
      body: { email: parsed.data.email, otp: parsed.data.otp, password: parsed.data.password },
      headers: await authHeaders(locale),
    });
  } catch (error) {
    return authFailure(error);
  }
  redirect(withQuery(localePath(locale, "/auth/sign-in"), { reset: "1" }));
}

export async function twoFactorAction(
  locale: Locale,
  next: string,
  mode: "totp" | "backup",
  _prev: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const raw = { code: str(form, "code").replace(/\s+/g, "") };
  const parsed = (mode === "totp" ? totpSchema : backupCodeSchema).safeParse(raw);
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  const limited = await limitAuth("2fa", await twoFactorKey(), 10);
  if (limited) return limited;
  const trustDevice = str(form, "trust") === "on";
  try {
    const headers = await authHeaders(locale);
    if (mode === "totp") {
      await auth.api.verifyTOTP({ body: { code: parsed.data.code, trustDevice }, headers });
    } else {
      await auth.api.verifyBackupCode({ body: { code: parsed.data.code, trustDevice }, headers });
    }
  } catch (error) {
    return authFailure(error);
  }
  redirect(toRoute(safeNext(next, home(locale))));
}

/** Kunci rate limit 2FA: cookie tantangan 2FA (bukan email, yang tidak diketahui di sini). */
async function twoFactorKey(): Promise<string> {
  const h = await authHeaders("id");
  const cookie = h.get("cookie") ?? "";
  return /two_factor=([^;]+)/.exec(cookie)?.[1]?.slice(0, 64) ?? "none";
}

export async function googleSignInAction(locale: Locale, next: string): Promise<void> {
  if (!googleConfigured()) {
    redirect(withQuery(localePath(locale, "/auth/sign-in"), { error: "google" }));
  }
  const res = await auth.api.signInSocial({
    body: {
      provider: "google",
      callbackURL: safeNext(next, home(locale)),
      errorCallbackURL: withQuery(localePath(locale, "/auth/sign-in"), { error: "google" }),
    },
    headers: await authHeaders(locale),
  });
  if (res.url) redirect(toRoute(res.url));
  redirect(localePath(locale, "/auth/sign-in"));
}

export async function signOutAction(locale: Locale): Promise<void> {
  try {
    await auth.api.signOut({ headers: await authHeaders(locale) });
  } catch {
    // Sesi sudah tidak ada → tetap anggap keluar.
  }
  redirect(withQuery(localePath(locale), { signedOut: "1" }));
}
