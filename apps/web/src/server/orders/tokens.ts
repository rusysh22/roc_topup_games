import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { resolveAuthSecret } from "../../lib/auth/secret";

/**
 * Token halaman order (02 PAY-01, 05 §5).
 * Token diturunkan deterministik dari `idempotencyKey` + rahasia server (32 byte hex) sehingga
 * 10 permintaan paralel dengan kunci idempotensi yang sama menerima token yang identik,
 * sementara DB hanya menyimpan `sha256(token)` (tidak pernah token mentah).
 */
export function deriveOrderToken(idempotencyKey: string): string {
  return createHmac("sha256", resolveAuthSecret())
    .update(`order-token:${idempotencyKey}`)
    .digest("hex");
}

export function hashOrderToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function verifyOrderToken(token: string, expectedHash: string): boolean {
  if (!token || !/^[0-9a-f]{64}$/i.test(expectedHash)) return false;
  const actual = hashOrderToken(token);
  const a = Buffer.from(actual, "utf8");
  const b = Buffer.from(expectedHash.toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
