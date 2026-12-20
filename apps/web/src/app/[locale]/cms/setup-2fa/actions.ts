"use server";

import { revalidatePath } from "next/cache";

import type { Locale } from "@/i18n/config";
import { auth } from "@/server/auth";
import { apiErrorCode, authHeaders, limitAuth } from "@/server/auth-actions";
import { readBackupCodes } from "@/server/two-factor-setup";
import { currentSession } from "@/server/user-session";

export type SetupResult =
  | { ok: true; backupCodes?: string[] }
  | { ok: false; error: string; vars?: Record<string, string | number> };

/**
 * Cadangan bila rahasia belum dibuat saat login (mis. sudah masuk dari toko lalu membuka
 * CMS): konfirmasi password sekali → rahasia TOTP dibuat → halaman menampilkan QR.
 */
export async function prepareTotpAction(locale: Locale, password: string): Promise<SetupResult> {
  const s = await currentSession();
  if (!s) return { ok: false, error: "accountLive.errors.generic" };
  const limited = await limitAuth("2fa-setup", s.user.id, 5);
  if (limited) return { ok: false, error: limited.error!, vars: limited.errorVars };
  try {
    await auth.api.enableTwoFactor({
      body: { password, method: "totp" },
      headers: await authHeaders(locale),
    });
  } catch (error) {
    const code = apiErrorCode(error);
    if (code === "INVALID_PASSWORD")
      return { ok: false, error: "accountLive.password.wrongCurrent" };
    if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
      return { ok: false, error: "accountLive.twoFa.needPassword" };
    }
    return { ok: false, error: "accountLive.errors.generic" };
  }
  revalidatePath(`/${locale}/cms/setup-2fa`);
  return { ok: true };
}

/** Kode 6 digit benar → 2FA aktif → kode cadangan dikembalikan untuk ditampilkan sekali. */
export async function verifyTotpAction(locale: Locale, code: string): Promise<SetupResult> {
  const s = await currentSession();
  if (!s) return { ok: false, error: "accountLive.errors.generic" };
  const clean = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean)) return { ok: false, error: "auth.errors.otpFormat" };
  const limited = await limitAuth("2fa-confirm", s.user.id, 10);
  if (limited) return { ok: false, error: limited.error!, vars: limited.errorVars };
  try {
    await auth.api.verifyTOTP({ body: { code: clean }, headers: await authHeaders(locale) });
  } catch {
    return { ok: false, error: "auth.errors.invalidTotp" };
  }
  return { ok: true, backupCodes: await readBackupCodes(s.user.id) };
}
