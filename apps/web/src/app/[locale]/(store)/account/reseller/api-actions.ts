"use server";

import { revalidatePath } from "next/cache";

import type { Locale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { limitAuth } from "@/server/auth-actions";
import { parseIpList, validCallbackUrl } from "@/lib/reseller/api-utils";
import { issueApiKey, revokeApiKey, updateApiSettings } from "@/server/reseller/api";
import { currentSession } from "@/server/user-session";

/** Aksi kunci API reseller (D-042). Sesi dibaca sendiri → hanya kunci milik pengguna ini. */

export type ApiKeyActionResult =
  { ok: true; key?: string; callbackSecret?: string } | { ok: false; error: string };

export async function issueApiKeyAction(locale: Locale): Promise<ApiKeyActionResult> {
  const s = await currentSession();
  if (!s) return { ok: false, error: "accountLive.errors.generic" };
  const limited = await limitAuth("api-key", s.user.id, 5);
  if (limited) return { ok: false, error: limited.error ?? "accountLive.errors.generic" };
  const res = await issueApiKey(s.user.id);
  if (!res.ok) return { ok: false, error: `resellerApi.errors.${res.error}` };
  revalidatePath(localePath(locale, "/account/reseller"));
  return { ok: true, key: res.key, callbackSecret: res.callbackSecret };
}

export async function saveApiSettingsAction(
  locale: Locale,
  form: FormData,
): Promise<ApiKeyActionResult> {
  const s = await currentSession();
  if (!s) return { ok: false, error: "accountLive.errors.generic" };
  const ips = parseIpList(String(form.get("ips") ?? ""));
  if (!ips) return { ok: false, error: "resellerApi.errors.IP_INVALID" };
  const callbackUrl = String(form.get("callbackUrl") ?? "").trim();
  if (!validCallbackUrl(callbackUrl)) return { ok: false, error: "resellerApi.errors.URL_INVALID" };
  const saved = await updateApiSettings(s.user.id, { ipWhitelist: ips, callbackUrl });
  if (!saved) return { ok: false, error: "resellerApi.errors.NO_KEY" };
  revalidatePath(localePath(locale, "/account/reseller"));
  return { ok: true };
}

export async function revokeApiKeyAction(locale: Locale): Promise<ApiKeyActionResult> {
  const s = await currentSession();
  if (!s) return { ok: false, error: "accountLive.errors.generic" };
  await revokeApiKey(s.user.id);
  revalidatePath(localePath(locale, "/account/reseller"));
  return { ok: true };
}
