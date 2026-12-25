"use server";

import { revalidatePath } from "next/cache";
import QRCode from "qrcode";
import { z } from "zod";

import type { Locale } from "@/i18n/config";
import { isLocale } from "@/i18n/config";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/auth/schemas";
import { normalizeWhatsApp } from "@/lib/checkout/account";
import { localePath } from "@/lib/routes";
import {
  addSavedId,
  deleteSavedId,
  LABEL_MAX,
  MAX_GAME_IDS,
  renameSavedId,
  type GameIdError,
} from "@/server/account/game-ids";
import { validatePin } from "@/lib/pin";
import { setTransactionPin, verifyAccountPassword } from "@/server/account/pin";
import { auth } from "@/server/auth";
import { apiErrorCode, authHeaders, limitAuth } from "@/server/auth-actions";
import { db } from "@/server/db";
import { markAllUserNotificationsRead } from "@/server/notifications/service";
import { currentSession, requireUser } from "@/server/user-session";
import { normalizeUsername, usernameProblem } from "@/lib/auth/username";

/**
 * Server action halaman akun. Setiap aksi membaca sesi SENDIRI (bukan dari argumen klien)
 * → pengguna hanya bisa mengubah data miliknya (04 DO-8, 11 isolasi data).
 * Hasil: `{ ok }` atau `{ error: kunci i18n, vars? }`; teks diterjemahkan di klien.
 */

export type AccountActionResult =
  | { ok: true; message?: string; vars?: Record<string, string | number> }
  | { ok: false; error: string; vars?: Record<string, string | number>; field?: string };

const NOT_SIGNED_IN: AccountActionResult = { ok: false, error: "accountLive.errors.generic" };

function str(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
}

function gameIdError(e: GameIdError): AccountActionResult {
  if (e === "limit")
    return { ok: false, error: "accountLive.gameIds.limit", vars: { max: MAX_GAME_IDS } };
  if (e === "labelInvalid") {
    return {
      ok: false,
      error: "accountLive.gameIds.errors.labelInvalid",
      vars: { max: LABEL_MAX },
    };
  }
  return { ok: false, error: `accountLive.gameIds.errors.${e}` };
}

function refreshAccount(locale: Locale) {
  revalidatePath(localePath(locale, "/account"), "layout");
}

// ------------------------------------------------------------ ID game (ACC-04)

export async function addGameIdAction(
  locale: Locale,
  input: { gameRef: string; label: string; values: Record<string, string>; nickname?: string },
): Promise<AccountActionResult> {
  const s = await currentSession();
  if (!s) return NOT_SIGNED_IN;
  const res = await addSavedId(s.user.id, input);
  if (!res.ok) return gameIdError(res.error);
  refreshAccount(locale);
  return {
    ok: true,
    message: res.value.created ? "accountLive.gameIds.saved" : "accountLive.gameIds.alreadySaved",
  };
}

export async function renameGameIdAction(
  locale: Locale,
  id: string,
  label: string,
): Promise<AccountActionResult> {
  const s = await currentSession();
  if (!s) return NOT_SIGNED_IN;
  const res = await renameSavedId(s.user.id, id, label);
  if (!res.ok) return gameIdError(res.error);
  refreshAccount(locale);
  return { ok: true, message: "accountLive.gameIds.renamed" };
}

export async function deleteGameIdAction(locale: Locale, id: string): Promise<AccountActionResult> {
  const s = await currentSession();
  if (!s) return NOT_SIGNED_IN;
  const res = await deleteSavedId(s.user.id, id);
  if (!res.ok) return gameIdError(res.error);
  refreshAccount(locale);
  return { ok: true };
}

// ------------------------------------------------------------ Profil

const profileSchema = z.object({
  name: z.string().trim().min(2).max(60),
  phone: z.string().trim().max(32),
});

export async function updateProfileAction(
  locale: Locale,
  form: FormData,
): Promise<AccountActionResult> {
  const s = await currentSession();
  if (!s) return NOT_SIGNED_IN;
  const parsed = profileSchema.safeParse({ name: str(form, "name"), phone: str(form, "phone") });
  if (!parsed.success) {
    return { ok: false, error: "accountLive.profile.nameInvalid", field: "name" };
  }
  let phone = "";
  if (parsed.data.phone) {
    const normalized = normalizeWhatsApp(parsed.data.phone);
    if (!normalized)
      return { ok: false, error: "accountLive.profile.phoneInvalid", field: "phone" };
    phone = normalized;
    const taken = await db.user.findFirst({
      where: { phone, id: { not: s.user.id } },
      select: { id: true },
    });
    if (taken) return { ok: false, error: "auth.errors.phoneTaken", field: "phone" };
  }
  // Username (D-042): kosong = tidak diubah (tidak bisa dihapus agar tetap bisa dipakai masuk).
  const usernameRaw = str(form, "username").trim().replace(/^@/, "");
  let usernameData: { username: string; displayUsername: string } | undefined;
  if (usernameRaw) {
    const problem = usernameProblem(usernameRaw);
    if (problem) return { ok: false, error: `auth.errors.username.${problem}`, field: "username" };
    const username = normalizeUsername(usernameRaw);
    const taken = await db.user.findFirst({
      where: { username, id: { not: s.user.id } },
      select: { id: true },
    });
    if (taken) return { ok: false, error: "auth.errors.username.taken", field: "username" };
    usernameData = { username, displayUsername: usernameRaw };
  }
  try {
    await db.user.update({
      where: { id: s.user.id },
      data: { name: parsed.data.name, phone, ...usernameData },
    });
  } catch {
    // Bentrok unik di detik yang sama.
    return { ok: false, error: "auth.errors.username.taken", field: "username" };
  }
  refreshAccount(locale);
  return { ok: true, message: "accountLive.profile.saved" };
}

// ------------------------------------------------------------ PIN transaksi (D-039)

/** Buat / ganti / atur ulang PIN: selalu konfirmasi password akun (menangani PIN lupa). */
export async function setPinAction(locale: Locale, form: FormData): Promise<AccountActionResult> {
  const s = await currentSession();
  if (!s) return NOT_SIGNED_IN;
  const pin = str(form, "pin").trim();
  const confirm = str(form, "confirm").trim();
  const err = validatePin(pin, confirm);
  if (err === "format") return { ok: false, error: "checkout.pin.errors.format", field: "pin" };
  if (err === "weak") return { ok: false, error: "checkout.pin.errors.weak", field: "pin" };
  if (err === "match") return { ok: false, error: "checkout.pin.errors.match", field: "confirm" };
  const limited = await limitAuth("set-pin", s.user.id, 5);
  if (limited) return { ok: false, error: limited.error!, vars: limited.errorVars };
  if (!(await verifyAccountPassword(s.user.id, str(form, "password")))) {
    return { ok: false, error: "accountLive.password.wrongCurrent", field: "password" };
  }
  await setTransactionPin(s.user.id, pin);
  refreshAccount(locale);
  return { ok: true, message: "accountLive.pin.saved" };
}

// ------------------------------------------------------------ Password & sesi (ACC-07)

export async function changePasswordAction(
  locale: Locale,
  form: FormData,
): Promise<AccountActionResult> {
  const s = await currentSession();
  if (!s) return NOT_SIGNED_IN;
  const current = str(form, "current");
  const next = str(form, "next");
  if (next.length < PASSWORD_MIN) {
    return {
      ok: false,
      error: "auth.errors.passwordShort",
      vars: { min: PASSWORD_MIN },
      field: "next",
    };
  }
  if (next.length > PASSWORD_MAX) {
    return {
      ok: false,
      error: "auth.errors.passwordLong",
      vars: { max: PASSWORD_MAX },
      field: "next",
    };
  }
  if (next !== str(form, "confirm")) {
    return { ok: false, error: "auth.errors.passwordMismatch", field: "confirm" };
  }
  const limited = await limitAuth("change-password", s.user.id, 5);
  if (limited) return { ok: false, error: limited.error!, vars: limited.errorVars };
  try {
    await auth.api.changePassword({
      body: { currentPassword: current, newPassword: next, revokeOtherSessions: true },
      headers: await authHeaders(locale),
    });
  } catch (error) {
    const code = apiErrorCode(error);
    if (code === "INVALID_PASSWORD" || code === "INVALID_EMAIL_OR_PASSWORD") {
      return { ok: false, error: "accountLive.password.wrongCurrent", field: "current" };
    }
    if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
      return { ok: false, error: "accountLive.password.noPassword" };
    }
    return { ok: false, error: "accountLive.errors.generic" };
  }
  refreshAccount(locale);
  return { ok: true, message: "accountLive.password.changed" };
}

/** Cabut satu sesi milik pengguna ini (bukan sesi aktif sekarang — itu lewat Keluar). */
export async function revokeSessionAction(
  locale: Locale,
  sessionId: string,
): Promise<AccountActionResult> {
  const s = await currentSession();
  if (!s) return NOT_SIGNED_IN;
  if (sessionId === s.session.id) return { ok: false, error: "accountLive.errors.generic" };
  await db.session.deleteMany({ where: { id: sessionId, userId: s.user.id } });
  refreshAccount(locale);
  return { ok: true, message: "account.settings.revoked" };
}

export async function revokeOtherSessionsAction(locale: Locale): Promise<AccountActionResult> {
  const s = await currentSession();
  if (!s) return NOT_SIGNED_IN;
  await db.session.deleteMany({ where: { userId: s.user.id, id: { not: s.session.id } } });
  refreshAccount(locale);
  return { ok: true, message: "accountLive.sessions.revokedOthers" };
}

// ------------------------------------------------------------ 2FA TOTP (ACC-07)

export type TwoFactorSetup = { qrSvg: string; secret: string; backupCodes: string[] };

/** Langkah 1: password benar → rahasia TOTP dibuat (belum aktif sampai kode diverifikasi). */
export async function startTwoFactorAction(
  locale: Locale,
  password: string,
): Promise<
  { ok: true; setup: TwoFactorSetup } | { ok: false; error: string; vars?: Record<string, number> }
> {
  const s = await currentSession();
  if (!s) return { ok: false, error: "accountLive.errors.generic" };
  const limited = await limitAuth("2fa-setup", s.user.id, 5);
  if (limited)
    return { ok: false, error: limited.error!, vars: limited.errorVars as Record<string, number> };
  try {
    const res = await auth.api.enableTwoFactor({
      body: { password, method: "totp" },
      headers: await authHeaders(locale),
    });
    if (res.method !== "totp") return { ok: false, error: "accountLive.errors.generic" };
    const secret = new URL(res.totpURI).searchParams.get("secret") ?? "";
    const qrSvg = await QRCode.toString(res.totpURI, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
    });
    return { ok: true, setup: { qrSvg, secret, backupCodes: res.backupCodes } };
  } catch (error) {
    const code = apiErrorCode(error);
    if (code === "INVALID_PASSWORD")
      return { ok: false, error: "accountLive.password.wrongCurrent" };
    if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
      return { ok: false, error: "accountLive.twoFa.needPassword" };
    }
    return { ok: false, error: "accountLive.errors.generic" };
  }
}

/** Langkah 2: kode dari aplikasi benar → 2FA aktif. */
export async function confirmTwoFactorAction(
  locale: Locale,
  code: string,
): Promise<AccountActionResult> {
  const s = await currentSession();
  if (!s) return NOT_SIGNED_IN;
  if (!/^\d{6}$/.test(code.trim())) return { ok: false, error: "auth.errors.otpFormat" };
  const limited = await limitAuth("2fa-confirm", s.user.id, 10);
  if (limited) return { ok: false, error: limited.error!, vars: limited.errorVars };
  try {
    await auth.api.verifyTOTP({ body: { code: code.trim() }, headers: await authHeaders(locale) });
  } catch {
    return { ok: false, error: "auth.errors.invalidTotp" };
  }
  refreshAccount(locale);
  return { ok: true, message: "account.twoFa.enabled" };
}

export async function disableTwoFactorAction(
  locale: Locale,
  password: string,
): Promise<AccountActionResult> {
  const s = await currentSession();
  if (!s) return NOT_SIGNED_IN;
  // Pengguna CMS wajib 2FA (09 §5): tidak boleh mematikannya sendiri.
  const cms = await db.cmsUser.findFirst({ where: { userId: s.user.id, active: true } });
  if (cms) return { ok: false, error: "accountLive.twoFa.requiredCms" };
  const limited = await limitAuth("2fa-disable", s.user.id, 5);
  if (limited) return { ok: false, error: limited.error!, vars: limited.errorVars };
  try {
    await auth.api.disableTwoFactor({ body: { password }, headers: await authHeaders(locale) });
  } catch (error) {
    if (apiErrorCode(error) === "INVALID_PASSWORD") {
      return { ok: false, error: "accountLive.password.wrongCurrent" };
    }
    return { ok: false, error: "accountLive.errors.generic" };
  }
  refreshAccount(locale);
  return { ok: true, message: "account.twoFa.disabled" };
}

export async function markNotificationsReadAction(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  const { user } = await requireUser(locale, `/${locale}/account`);
  await markAllUserNotificationsRead(user.id);
  revalidatePath(`/${locale}/account`);
}
