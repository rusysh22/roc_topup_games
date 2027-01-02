import "server-only";

import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

import { PIN_LOCK_MINUTES, PIN_MAX_ATTEMPTS, validatePin, type PinError } from "@/lib/pin";

import { auth } from "../auth";
import { db } from "../db";

/**
 * PIN transaksi (OI-14/OI-22, D-039). Hash scrypt + salt acak, tidak pernah disimpan polos.
 * Wajib saat membayar dengan saldo. 5 kali salah berturut-turut → dikunci 15 menit.
 */

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const KEY_LEN = 32;

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(pin, salt, KEY_LEN);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPinHash(pin: string, stored: string): Promise<boolean> {
  const [algo, saltB64, hashB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(pin, Buffer.from(saltB64, "base64"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export type PinCheck =
  | { ok: true }
  | {
      ok: false;
      code: "PIN_REQUIRED" | "PIN_WRONG" | "PIN_LOCKED" | "PIN_INVALID";
      attemptsLeft?: number;
      lockedUntil?: string;
      pinError?: PinError;
    };

/**
 * Cek PIN untuk pembayaran saldo. Bila pengguna belum punya PIN, `pinConfirm` wajib dan PIN
 * baru langsung disimpan (alur "buat PIN" di dialog konfirmasi checkout).
 */
export async function checkTransactionPin(
  userId: string,
  pin: string | undefined,
  pinConfirm: string | undefined,
  now = new Date(),
): Promise<PinCheck> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { pinHash: true, pinFailedCount: true, pinLockedUntil: true },
  });
  if (!user) return { ok: false, code: "PIN_REQUIRED" };
  const clean = (pin ?? "").trim();

  if (!user.pinHash) {
    if (!clean || pinConfirm === undefined) return { ok: false, code: "PIN_REQUIRED" };
    const err = validatePin(clean, pinConfirm.trim());
    if (err) return { ok: false, code: "PIN_INVALID", pinError: err };
    await db.user.update({
      where: { id: userId },
      data: { pinHash: await hashPin(clean), pinFailedCount: 0, pinLockedUntil: null },
    });
    return { ok: true };
  }

  if (user.pinLockedUntil && user.pinLockedUntil > now) {
    return { ok: false, code: "PIN_LOCKED", lockedUntil: user.pinLockedUntil.toISOString() };
  }
  if (!/^\d{6}$/.test(clean)) return { ok: false, code: "PIN_REQUIRED" };

  // Kunci lama sudah lewat → hitungan mulai dari nol lagi.
  if (user.pinLockedUntil) {
    await db.user.updateMany({
      where: { id: userId, pinLockedUntil: user.pinLockedUntil },
      data: { pinFailedCount: 0, pinLockedUntil: null },
    });
  }
  // Percobaan dihitung SEBELUM dicek: puluhan tebakan bersamaan tidak bisa berbagi satu hitungan.
  const { pinFailedCount: attempt } = await db.user.update({
    where: { id: userId },
    data: { pinFailedCount: { increment: 1 } },
    select: { pinFailedCount: true },
  });
  if (attempt <= PIN_MAX_ATTEMPTS && (await verifyPinHash(clean, user.pinHash))) {
    await db.user.update({
      where: { id: userId },
      data: { pinFailedCount: 0, pinLockedUntil: null },
    });
    return { ok: true };
  }
  if (attempt >= PIN_MAX_ATTEMPTS) {
    const lockedUntil = new Date(now.getTime() + PIN_LOCK_MINUTES * 60_000);
    await db.user.update({
      where: { id: userId },
      data: { pinFailedCount: 0, pinLockedUntil: lockedUntil },
    });
    return { ok: false, code: "PIN_LOCKED", lockedUntil: lockedUntil.toISOString() };
  }
  return { ok: false, code: "PIN_WRONG", attemptsLeft: PIN_MAX_ATTEMPTS - attempt };
}

/** Cocokkan password akun (akun kredensial) — dipakai sebelum membuat/mengganti PIN. */
export async function verifyAccountPassword(userId: string, password: string): Promise<boolean> {
  const account = await db.account.findFirst({
    where: { userId, providerId: "credential" },
    select: { password: true },
  });
  if (!account?.password || !password) return false;
  const ctx = await auth.$context;
  return ctx.password.verify({ hash: account.password, password });
}

/** Simpan PIN baru (setelah password diverifikasi pemanggil). Membuka kunci yang ada. */
export async function setTransactionPin(userId: string, pin: string): Promise<void> {
  await db.user.update({
    where: { id: userId },
    data: { pinHash: await hashPin(pin), pinFailedCount: 0, pinLockedUntil: null },
  });
}
