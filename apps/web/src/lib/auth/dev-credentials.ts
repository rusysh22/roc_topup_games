import { hashPassword, symmetricEncrypt } from "better-auth/crypto";

import { resolveAuthSecret } from "./secret";

/**
 * Kredensial akun CMS DEMO untuk seed dev (Batch 04). Hanya dipakai `prisma/seed-dev.ts`
 * (menolak production). Format sama persis dengan yang ditulis Better Auth:
 * password scrypt, rahasia TOTP & kode cadangan terenkripsi dengan kunci auth.
 *
 * Nilai bawaan sengaja diketahui (dev & E2E menghitung kode TOTP dari rahasia ini);
 * ganti lewat `SEED_CMS_PASSWORD` / `SEED_CMS_TOTP_SECRET` bila perlu.
 */
export const DEV_CMS_PASSWORD = "Rahasia-Dev-123";
/** Rahasia TOTP mentah, 32 karakter (sama dengan panjang buatan Better Auth). */
export const DEV_CMS_TOTP_SECRET = "rddevcmstotpsecret00000000000001";

export type DevCredentials = {
  passwordHash: string;
  encryptedTotpSecret: string;
  encryptedBackupCodes: string;
};

export async function devCredentials(
  password: string,
  totpSecret: string,
  backupCodes: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<DevCredentials> {
  const key = resolveAuthSecret(env);
  return {
    passwordHash: await hashPassword(password),
    encryptedTotpSecret: await symmetricEncrypt({ key, data: totpSecret }),
    encryptedBackupCodes: await symmetricEncrypt({ key, data: JSON.stringify(backupCodes) }),
  };
}

/** Base32 (RFC 4648, tanpa padding) — untuk URI otpauth aplikasi autentikator. */
export function base32(input: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of Buffer.from(input, "utf8")) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += alphabet[(value << (5 - bits)) & 31];
  return out;
}
