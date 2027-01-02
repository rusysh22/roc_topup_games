import "server-only";

import { APIError } from "better-auth";
import { headers } from "next/headers";

import type { Locale } from "@/i18n/config";
import { authErrorKey } from "@/lib/auth/schemas";

import { LOCALE_HEADER } from "./auth";
import { clientIp } from "./client-ip";
import { verifyTurnstile } from "./fraud/turnstile";
import { MailNotConfiguredError } from "./mail/transport";
import { rateLimit } from "./rate-limit";
import { maskLogin, recordSecurityEvent, type SecurityEventType } from "./security/events";

/**
 * Bantuan server action auth. `auth.api.*` yang dipanggil langsung TIDAK melewati rate
 * limit HTTP Better Auth, jadi setiap aksi publik memanggil `limitAuth` sendiri (04 DO-8).
 */

/** Hasil aksi form (useActionState). Kunci = kunci kamus `auth.*`. */
export type AuthFormState = {
  error?: string;
  errorVars?: Record<string, string | number>;
  notice?: string;
  fields?: Record<string, string>;
  values?: Record<string, string>;
  /** Langkah kedua dalam satu halaman (mis. OTP masuk sudah terkirim). */
  step?: string;
};

export async function clientIpFromHeaders(): Promise<string> {
  return clientIp(await headers(), "local");
}

/** Header untuk `auth.api.*`: header request asli + bahasa email. */
export async function authHeaders(locale: Locale): Promise<Headers> {
  const h = new Headers(await headers());
  h.set(LOCALE_HEADER, locale);
  return h;
}

/** Catat kejadian masuk akun ke riwayat keamanan; `login` disamarkan. */
export async function reportAuth(
  type: SecurityEventType,
  action: string,
  login = "",
): Promise<void> {
  const h = await headers();
  recordSecurityEvent(type, {
    ip: clientIp(h, "local"),
    path: `auth:${action}`,
    method: "POST",
    userAgent: h.get("user-agent"),
    detail: login ? maskLogin(login) : "",
  });
}

/** Batas per IP + kunci (email, dsb.). `null` = boleh lanjut. */
export async function limitAuth(
  action: string,
  key: string,
  limit: number,
  windowMs = 60_000,
): Promise<AuthFormState | null> {
  const ip = await clientIpFromHeaders();
  for (const bucket of [`auth:${action}:ip:${ip}`, `auth:${action}:key:${key}`]) {
    const r = rateLimit(bucket, bucket.includes(":ip:") ? limit * 3 : limit, windowMs);
    if (!r.ok) {
      await reportAuth("RATE_LIMITED", action);
      return { error: "auth.errors.rateLimited", errorVars: { seconds: r.retryAfterSec } };
    }
  }
  return null;
}

/** Verifikasi robot (Turnstile) dari form auth. `null` = lolos / belum dikonfigurasi. */
export async function checkCaptcha(
  form: FormData,
  values?: Record<string, string>,
): Promise<AuthFormState | null> {
  const token = form.get("cf-turnstile-response");
  const res = await verifyTurnstile(
    typeof token === "string" ? token : undefined,
    await clientIpFromHeaders(),
  );
  if (res.ok) return null;
  await reportAuth("CAPTCHA_FAILED", "captcha");
  return { error: "auth.errors.captcha", values };
}

/** Kode error dari APIError Better Auth (body.code), atau undefined. */
export function apiErrorCode(error: unknown): string | undefined {
  if (error instanceof APIError) {
    const body = error.body as { code?: unknown } | undefined;
    return typeof body?.code === "string" ? body.code : undefined;
  }
  return undefined;
}

/** Error tak terduga → state form. Error yang bukan dari auth/mail dilempar ulang. */
export function authFailure(error: unknown, values?: Record<string, string>): AuthFormState {
  if (error instanceof MailNotConfiguredError)
    return { error: "auth.errors.mailUnavailable", values };
  if (error instanceof APIError) return { error: authErrorKey(apiErrorCode(error)), values };
  // Kegagalan kirim SMTP (jaringan) juga bukan salah pengguna.
  if (error instanceof Error && /smtp|ECONNREFUSED|ETIMEDOUT/i.test(error.message)) {
    return { error: "auth.errors.mailUnavailable", values };
  }
  throw error;
}
