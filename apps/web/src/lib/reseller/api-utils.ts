import { createHash, createHmac } from "node:crypto";

/** Helper murni API reseller (D-042) — tanpa DB, dipakai server & tes unit. */

export const API_KEY_PREFIX = "rdk_";

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function signCallback(secret: string, timestamp: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

/** IP whitelist: baris/koma → daftar IP unik yang valid (IPv4/IPv6 sederhana), maks 20. */
export function parseIpList(raw: string): string[] | null {
  const items = raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const ok = items.every(
    (ip) => /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) || /^[0-9a-f:]{2,39}$/i.test(ip),
  );
  if (!ok || items.length > 20) return null;
  return [...new Set(items)];
}

/** URL callback: wajib https (http hanya untuk localhost saat pengembangan). */
export function validCallbackUrl(raw: string): boolean {
  if (!raw) return true;
  try {
    const u = new URL(raw);
    if (u.protocol === "https:") return raw.length <= 300;
    return (
      process.env.NODE_ENV !== "production" &&
      u.protocol === "http:" &&
      (u.hostname === "localhost" || u.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

/** Ambil kunci dari `Authorization: Bearer …` atau `X-API-Key`. */
export function readApiKey(headers: Headers): string {
  const auth = headers.get("authorization") ?? "";
  const bearer = /^Bearer\s+(\S+)$/i.exec(auth)?.[1];
  return (bearer ?? headers.get("x-api-key") ?? "").trim();
}
