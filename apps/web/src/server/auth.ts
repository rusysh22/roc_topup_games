import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { emailOTP, twoFactor } from "better-auth/plugins";

import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from "@/i18n/config";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/auth/schemas";
import { resolveAuthSecret } from "@/lib/auth/secret";

import { verifyAnyPassword } from "./auth-password";
import { db } from "./db";
import { otpMail } from "./mail/templates";
import { deliverMail } from "./mail/transport";

/**
 * Better Auth (05 §2 Auth, PRD ACC-01/07). Satu instance untuk toko & CMS.
 *
 * - Email + password, verifikasi email wajib sebelum sesi dibuat (OTP 6 digit via email).
 * - Masuk dengan OTP email (hanya akun yang sudah terdaftar).
 * - Lupa password lewat OTP email; semua sesi dicabut setelah reset.
 * - Google hanya bila GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET diisi (selain itu NOT_CONFIGURED).
 * - 2FA TOTP + kode cadangan. Wajib untuk pengguna CMS (ditegakkan di `server/session.ts`).
 *
 * UI memanggil `auth.api.*` dari server action (plugin `nextCookies` menulis cookie). Endpoint
 * HTTP `/api/auth/*` tetap ada (callback Google, keluar) dan dilindungi rate limit bawaan.
 */

export const OTP_MINUTES = 10;
export const LOCALE_HEADER = "x-rd-locale";

export function googleConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
}

/** Bahasa email: header dari server action → cookie `rd_locale` → default. */
export function localeFromHeaders(headers: Headers | undefined | null): Locale {
  const explicit = headers?.get(LOCALE_HEADER);
  if (isLocale(explicit)) return explicit;
  const cookie = headers?.get("cookie") ?? "";
  const match = new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`).exec(cookie);
  const value = match?.[1];
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

const appUrl = process.env.BETTER_AUTH_URL || process.env.APP_URL || "http://localhost:3000";

/** Nama penerbit di aplikasi autentikator (TOTP). */
export const TOTP_ISSUER = "Maple TopUp";

export const auth = betterAuth({
  appName: "Maple TopUp",
  baseURL: appUrl,
  secret: resolveAuthSecret(),
  trustedOrigins: [appUrl, process.env.APP_URL ?? ""].filter(Boolean),
  database: prismaAdapter(db, { provider: "postgresql" }),
  user: {
    additionalFields: {
      phone: { type: "string", required: false, defaultValue: "", input: false },
      tier: { type: "string", required: false, defaultValue: "MEMBER", input: false },
      locale: { type: "string", required: false, defaultValue: DEFAULT_LOCALE, input: true },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: PASSWORD_MIN,
    maxPasswordLength: PASSWORD_MAX,
    revokeSessionsOnPasswordReset: true,
    // Menerima juga hash bcrypt situs lama (D-051); hash baru tetap scrypt bawaan.
    password: { verify: verifyAnyPassword },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
  },
  socialProviders: googleConfigured()
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID ?? "",
          clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        },
      }
    : {},
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-in/email-otp": { window: 60, max: 10 },
      "/sign-up/email": { window: 60, max: 5 },
      "/email-otp/send-verification-otp": { window: 60, max: 5 },
      "/forget-password/email-otp": { window: 60, max: 5 },
      "/two-factor/verify-totp": { window: 60, max: 10 },
      "/two-factor/verify-backup-code": { window: 60, max: 10 },
    },
  },
  advanced: {
    cookiePrefix: "rd",
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: OTP_MINUTES * 60,
      allowedAttempts: 5,
      storeOTP: "hashed",
      disableSignUp: true,
      overrideDefaultEmailVerification: true,
      sendVerificationOnSignUp: true,
      async sendVerificationOTP({ email, otp, type }, ctx) {
        const locale = localeFromHeaders(ctx?.headers ?? ctx?.request?.headers);
        await deliverMail(otpMail({ to: email, otp, purpose: type, locale, minutes: OTP_MINUTES }));
      },
    }),
    twoFactor({
      issuer: TOTP_ISSUER,
      totpOptions: { digits: 6, period: 30 },
      backupCodeOptions: { amount: 10, length: 10 },
    }),
    // Wajib terakhir: menulis Set-Cookie dari `auth.api.*` ke respons server action.
    nextCookies(),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
