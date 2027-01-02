import { createHmac, timingSafeEqual } from "node:crypto";

import { resolveAuthSecret } from "./auth/secret";

/**
 * Bukti kirim & bukti refund adalah data pembeli, bukan media toko (D-072). Berkasnya hanya
 * dibuka lewat tautan bertanda tangan yang kedaluwarsa; tautan dibuat saat halaman yang sudah
 * lolos pemeriksaan akses (token order pembeli atau izin CMS) dirender.
 */
const PRIVATE_FOLDERS = new Set(["proofs", "refunds"]);
const HOUR = 3_600_000;

export function isPrivateMedia(key: string): boolean {
  return PRIVATE_FOLDERS.has(key.slice(0, key.indexOf("/")));
}

function sign(key: string, exp: number): string {
  return createHmac("sha256", resolveAuthSecret()).update(`media:${key}:${exp}`).digest("hex");
}

/** Berlaku 2–3 jam. Dibulatkan per jam supaya URL tetap sama saat halaman menyegarkan diri. */
export function mediaSignature(key: string, now = Date.now()): string {
  const exp = (Math.floor(now / HOUR) + 3) * HOUR;
  return `e=${exp}&s=${sign(key, exp)}`;
}

export function verifyMediaSignature(
  key: string,
  e: string | null,
  s: string | null,
  now = Date.now(),
): boolean {
  if (!e || !s || !/^\d{13}$/.test(e) || !/^[0-9a-f]{64}$/.test(s)) return false;
  const exp = Number(e);
  if (exp <= now) return false;
  return timingSafeEqual(Buffer.from(s), Buffer.from(sign(key, exp)));
}
