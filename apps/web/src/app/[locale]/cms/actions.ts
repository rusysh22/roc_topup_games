"use server";

import { redirect } from "next/navigation";

import { cms2faExempt } from "@/lib/auth/cms-exempt";
import type { Locale } from "@/i18n/config";
import { fieldErrors, signInSchema } from "@/lib/auth/schemas";
import { localePath, toRoute } from "@/lib/routes";
import { auth } from "@/server/auth";
import {
  apiErrorCode,
  authFailure,
  authHeaders,
  checkCaptcha,
  limitAuth,
  reportAuth,
  type AuthFormState,
} from "@/server/auth-actions";
import { safeLocale } from "@/server/cms-actions";
import { db } from "@/server/db";

/** Keluar dari CMS = keluar dari sesi akun (satu sesi Better Auth). */
export async function signOutAction(locale: string): Promise<void> {
  const loc = safeLocale(locale);
  try {
    await auth.api.signOut({ headers: await authHeaders(loc) });
  } catch {
    // Sesi sudah tidak ada → tetap anggap keluar.
  }
  redirect(localePath(loc, "/cms/login"));
}

function str(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
}

/** Header request + cookie sesi yang baru saja ditulis `signInEmail` (belum ada di request). */
function withNewCookies(base: Headers, setCookies: string[]): Headers {
  const h = new Headers(base);
  const pairs = setCookies.map((c) => c.split(";")[0]!.trim()).filter(Boolean);
  const existing = h.get("cookie");
  h.set("cookie", [existing, ...pairs].filter(Boolean).join("; "));
  return h;
}

/**
 * Login CMS (09 §5). Sama dengan login toko, ditambah: pengguna CMS yang BELUM punya 2FA
 * langsung dibuatkan rahasia TOTP memakai password yang baru saja dimasukkan, lalu
 * diarahkan ke `/cms/setup-2fa` yang langsung menampilkan QR + kunci — tanpa klik
 * "Aktifkan" dan tanpa mengetik password lagi.
 */
/** Isian tanpa "@" dianggap username; yang tidak dikenal diteruskan apa adanya (gagal validasi). */
async function cmsLoginEmail(login: string): Promise<string> {
  const value = login.trim();
  if (!value || value.includes("@")) return login;
  const user = await db.user.findUnique({
    where: { username: value.toLowerCase() },
    select: { email: true },
  });
  return user?.email ?? login;
}

export async function cmsSignInAction(
  locale: Locale,
  _prev: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const raw = { email: await cmsLoginEmail(str(form, "email")), password: str(form, "password") };
  const parsed = signInSchema.safeParse(raw);
  const values = { email: str(form, "email") };
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values };
  const limited = await limitAuth("sign-in", parsed.data.email, 10);
  if (limited) return { ...limited, values };
  const captcha = await checkCaptcha(form, values);
  if (captcha) return captcha;

  const cmsHome = localePath(locale, "/cms");
  const base = await authHeaders(locale);
  let target: string = cmsHome;
  try {
    const { headers: setHeaders, response } = await auth.api.signInEmail({
      body: { email: parsed.data.email, password: parsed.data.password },
      headers: base,
      returnHeaders: true,
    });
    if ("twoFactorRedirect" in response && response.twoFactorRedirect) {
      target = `${localePath(locale, "/auth/two-factor")}?next=${encodeURIComponent(cmsHome)}`;
    } else if ("user" in response && response.user) {
      const userId = response.user.id;
      const [user, cms] = await Promise.all([
        db.user.findUnique({ where: { id: userId }, select: { twoFactorEnabled: true } }),
        db.cmsUser.findFirst({
          where: {
            active: true,
            OR: [{ userId }, { email: parsed.data.email.toLowerCase(), userId: null }],
          },
          select: { id: true },
        }),
      ]);
      if (cms && !user?.twoFactorEnabled && !cms2faExempt(parsed.data.email)) {
        try {
          await auth.api.enableTwoFactor({
            body: { password: parsed.data.password, method: "totp" },
            headers: withNewCookies(base, setHeaders.getSetCookie()),
          });
        } catch {
          // Sudah masuk; halaman setup menawarkan konfirmasi password sebagai cadangan.
        }
        target = localePath(locale, "/cms/setup-2fa");
      }
    }
  } catch (error) {
    if (apiErrorCode(error) === "EMAIL_NOT_VERIFIED") {
      redirect(
        toRoute(
          `${localePath(locale, "/auth/verify")}?email=${encodeURIComponent(parsed.data.email)}&next=${encodeURIComponent(cmsHome)}`,
        ),
      );
    }
    await reportAuth("CMS_LOGIN_FAILED", "cms", values.email);
    return authFailure(error, values);
  }
  // Dengan 2FA, masuk baru selesai setelah kode diterima (dicatat di aksi 2FA).
  if (!target.includes("/auth/two-factor")) await reportAuth("CMS_LOGIN", "cms", values.email);
  redirect(toRoute(target));
}
