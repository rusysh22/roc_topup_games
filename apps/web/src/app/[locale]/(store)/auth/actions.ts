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
import { parseLoginId, type LoginId } from "@/lib/auth/login-id";
import { normalizeUsername, usernameCandidates, usernameProblem } from "@/lib/auth/username";
import { safeNext } from "@/lib/auth/safe-next";
import { normalizePhoneIntl } from "@/lib/checkout/account";
import { localePath, toRoute } from "@/lib/routes";
import { afterSignIn, dismissSecurityPrompt } from "@/server/account/security-prompt";
import { auth, googleConfigured } from "@/server/auth";
import {
  apiErrorCode,
  authFailure,
  reportAuth,
  authHeaders,
  checkCaptcha,
  limitAuth,
  type AuthFormState,
} from "@/server/auth-actions";
import { db } from "@/server/db";
import { currentUser } from "@/server/user-session";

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
  let userId: string | undefined;
  try {
    const res = await auth.api.signInEmail({
      body: { email, password: parsed.data.password },
      headers: await authHeaders(locale),
    });
    twoFactor = "twoFactorRedirect" in res && Boolean(res.twoFactorRedirect);
    if ("user" in res) userId = res.user?.id;
  } catch (error) {
    if (apiErrorCode(error) === "EMAIL_NOT_VERIFIED") {
      // `sendOnSignIn` sudah mengirim OTP baru → lanjut ke halaman verifikasi.
      redirect(withQuery(localePath(locale, "/auth/verify"), { email, next }));
    }
    await reportAuth("LOGIN_FAILED", "sign-in", raw.login);
    return authFailure(error, values);
  }
  const target = safeNext(next, home(locale));
  if (twoFactor) redirect(withQuery(localePath(locale, "/auth/two-factor"), { next: target }));
  redirect(toRoute(await afterSignIn(userId, locale, target)));
}

/**
 * Nomor WA / username → email akun. Tidak terdaftar / nomor dipakai >1 akun → alamat yang pasti gagal,
 * sehingga respons sama dengan password salah (tidak membocorkan nomor terdaftar).
 */
async function resolveLoginEmail(id: LoginId): Promise<string> {
  if (id.kind === "email") return id.value;
  if (id.kind === "username") {
    const user = await db.user.findUnique({
      where: { username: id.value },
      select: { email: true },
    });
    return user?.email ?? "no-account@invalid.local";
  }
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
  let userId: string | undefined;
  try {
    const res = await auth.api.signInEmailOTP({
      body: { email: parsed.data.email, otp: parsed.data.otp },
      headers: await authHeaders(locale),
    });
    twoFactor = "twoFactorRedirect" in res && Boolean(res.twoFactorRedirect);
    if ("user" in res) userId = res.user?.id;
  } catch (error) {
    await reportAuth("LOGIN_FAILED", "sign-in-otp", values.email ?? "");
    return { ...authFailure(error, values), step: "otp" };
  }
  const target = safeNext(next, home(locale));
  if (twoFactor) redirect(withQuery(localePath(locale, "/auth/two-factor"), { next: target }));
  redirect(toRoute(await afterSignIn(userId, locale, target)));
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
  const usernameRaw = str(form, "username");
  const values = {
    name: raw.name,
    email: raw.email,
    phone: str(form, "phone"),
    cc,
    username: usernameRaw,
  };
  const parsed = signUpSchema.safeParse(raw);
  const usernameError = !usernameRaw.trim()
    ? "auth.errors.required"
    : usernameProblem(usernameRaw)
      ? `auth.errors.username.${usernameProblem(usernameRaw)}`
      : null;
  if (!parsed.success || usernameError) {
    return {
      fields: {
        ...(parsed.success ? {} : fieldErrors(parsed.error)),
        ...(usernameError && { username: usernameError }),
      },
      values,
    };
  }
  const username = normalizeUsername(usernameRaw);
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
  const usernameTaken = await db.user.findFirst({
    where: { username, email: { not: parsed.data.email } },
    select: { id: true },
  });
  if (usernameTaken) return { fields: { username: "auth.errors.username.taken" }, values };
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
    // Akun baru (belum terverifikasi & tanpa nomor) → simpan nomor WA & username. Akun lama
    // tidak disentuh. Username bentrok di detik yang sama (unik di DB) → akun tetap jadi tanpa
    // username; pengguna bisa memasangnya di Akun › Profil.
    const userId = (res as { user?: { id?: string } } | null)?.user?.id;
    if (userId) {
      await db.user.updateMany({
        where: { id: userId, emailVerified: false, phone: "" },
        data: { phone },
      });
      await db.user
        .updateMany({
          where: { id: userId, emailVerified: false, username: null },
          data: { username, displayUsername: usernameRaw.trim().replace(/^@/, "") },
        })
        .catch(() => undefined);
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
  let email = "";
  try {
    const headers = await authHeaders(locale);
    const body = { code: parsed.data.code, trustDevice };
    const res =
      mode === "totp"
        ? await auth.api.verifyTOTP({ body, headers })
        : await auth.api.verifyBackupCode({ body, headers });
    email = res.user.email;
  } catch (error) {
    await reportAuth("TWO_FACTOR_FAILED", next.includes("/cms") ? "cms-2fa" : "2fa");
    return authFailure(error);
  }
  if (next.includes("/cms")) await reportAuth("CMS_LOGIN", "cms-2fa", email);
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

/** Lewati / selesai dari halaman saran PIN & 2FA → tidak ditampilkan lagi, lanjut ke tujuan. */
export async function leaveSecurityPromptAction(locale: Locale, next: string): Promise<void> {
  const user = await currentUser();
  if (user) await dismissSecurityPrompt(user.id);
  redirect(toRoute(safeNext(next, home(locale))));
}

export async function signOutAction(locale: Locale): Promise<void> {
  try {
    await auth.api.signOut({ headers: await authHeaders(locale) });
  } catch {
    // Sesi sudah tidak ada → tetap anggap keluar.
  }
  redirect(withQuery(localePath(locale), { signedOut: "1" }));
}

/**
 * Saran username yang BELUM dipakai (tombol "Buat otomatis" & chip saran di form daftar).
 * Hanya membaca DB; hasil dibatasi 4. `check` = cek ketersediaan satu username yang diketik.
 */
export async function suggestUsernamesAction(input: {
  name: string;
  email: string;
  seed?: number;
  check?: string;
}): Promise<{ suggestions: string[]; check?: "ok" | "taken" | "invalid" }> {
  const name = String(input.name ?? "").slice(0, 60);
  const email = String(input.email ?? "").slice(0, 254);
  const seed = Math.abs(Math.trunc(Number(input.seed) || 0)) % 1000;
  const candidates = usernameCandidates(name || "pemain", email, seed).slice(0, 10);
  const wanted = input.check ? normalizeUsername(String(input.check).slice(0, 40)) : "";
  const lookup = [...candidates, ...(wanted && !usernameProblem(wanted) ? [wanted] : [])];
  const taken = new Set(
    (
      await db.user.findMany({
        where: { username: { in: lookup } },
        select: { username: true },
      })
    ).map((u) => u.username),
  );
  return {
    suggestions: candidates.filter((c) => !taken.has(c)).slice(0, 4),
    ...(input.check !== undefined && {
      check: usernameProblem(wanted) ? "invalid" : taken.has(wanted) ? "taken" : "ok",
    }),
  };
}
