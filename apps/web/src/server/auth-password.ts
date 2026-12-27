import "server-only";

import { hashPassword, verifyPassword } from "better-auth/crypto";

import { isLegacyHash, verifyLegacyPassword } from "@/lib/auth/legacy-password";

import { db } from "./db";

/**
 * Verifikasi password untuk Better Auth. Hash bawaan = scrypt; hash bcrypt dari situs lama
 * (D-051) diterima lalu langsung diganti scrypt begitu password-nya terbukti benar.
 */
export async function verifyAnyPassword({
  hash,
  password,
}: {
  hash: string;
  password: string;
}): Promise<boolean> {
  if (!isLegacyHash(hash)) return verifyPassword({ hash, password });
  if (!(await verifyLegacyPassword(hash, password))) return false;
  try {
    // Hash bcrypt bergaram unik → hanya mengenai akun ini, dan hanya bila belum berubah.
    await db.account.updateMany({
      where: { providerId: "credential", password: hash },
      data: { password: await hashPassword(password) },
    });
  } catch (error) {
    // Password sudah benar: gagal memperbarui hash tidak boleh menggagalkan masuk.
    console.error("[auth] gagal memperbarui hash password lama", error);
  }
  return true;
}
