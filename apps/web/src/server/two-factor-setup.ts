import "server-only";

import { symmetricDecrypt } from "better-auth/crypto";
import QRCode from "qrcode";

import { auth, TOTP_ISSUER } from "./auth";
import { db } from "./db";

/**
 * Pendaftaran 2FA pertama kali (CMS wajib 2FA, 09 §5).
 *
 * `auth.api.enableTwoFactor` (butuh password) membuat baris `TwoFactor` dengan
 * `verified = false`. Halaman setup membaca baris itu di server untuk menampilkan QR,
 * kunci manual, dan tautan `otpauth://` — tanpa meminta password kedua kalinya dan tanpa
 * menyimpan rahasia di cookie. Rahasia didekripsi dengan kunci Better Auth yang sama.
 */

export type PendingTotp = {
  /** URI `otpauth://` — isi kode QR & tautan "buka di aplikasi". */
  uri: string;
  /** Kunci Base32 untuk dimasukkan manual (dikelompokkan 4 karakter di UI). */
  secret: string;
  /** SVG kode QR (dirender server, tanpa layanan pihak ketiga). */
  qrSvg: string;
};

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** RFC 4648 Base32 tanpa padding — sama dengan `@better-auth/utils/otp`. */
export function base32Encode(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

/** URI `otpauth://totp/...` — format sama dengan `createOTP().url()` Better Auth. */
export function totpUri(issuer: string, account: string, base32Secret: string): string {
  const params = new URLSearchParams({ secret: base32Secret, issuer, digits: "6", period: "30" });
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?${params}`;
}

async function decrypt(data: string): Promise<string> {
  const ctx = await auth.$context;
  return symmetricDecrypt({ key: ctx.secretConfig, data });
}

/** Rahasia TOTP yang sudah dibuat tapi belum diverifikasi; `null` bila belum ada. */
export async function readPendingTotp(user: {
  id: string;
  email: string;
}): Promise<PendingTotp | null> {
  const row = await db.twoFactor.findFirst({
    where: { userId: user.id, verified: false },
    select: { secret: true },
  });
  if (!row) return null;
  let raw: string;
  try {
    raw = await decrypt(row.secret);
  } catch {
    // Kunci auth berganti → rahasia lama tak terbaca; pengguna membuat ulang.
    return null;
  }
  // Rahasia impor (`base32:`) sudah Base32; rahasia buatan Better Auth dipakai sebagai byte UTF-8.
  const secret = raw.startsWith("base32:") ? raw.slice(7).toUpperCase() : base32Encode(raw);
  const uri = totpUri(TOTP_ISSUER, user.email, secret);
  const qrSvg = await QRCode.toString(uri, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return { uri, secret, qrSvg };
}

/** Kode cadangan aktif pengguna (didekripsi). Dipakai sekali, tepat setelah 2FA aktif. */
export async function readBackupCodes(userId: string): Promise<string[]> {
  const row = await db.twoFactor.findFirst({
    where: { userId, verified: true },
    select: { backupCodes: true },
  });
  if (!row) return [];
  try {
    const parsed: unknown = JSON.parse(await decrypt(row.backupCodes));
    return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === "string") : [];
  } catch {
    return [];
  }
}
