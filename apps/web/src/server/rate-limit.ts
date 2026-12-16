import "server-only";

/**
 * Rate limit jendela tetap, in-memory (04 DO-8: endpoint publik cek ID, buat order, lacak).
 * Per instance server — cukup untuk satu instance; multi-instance butuh store bersama
 * (Redis) di Batch 11. Kunci tidak menyimpan data pribadi selain IP.
 */

type Window = { count: number; resetAt: number };

const buckets = new Map<string, Window>();
const MAX_KEYS = 10_000;

export type RateResult = { ok: true } | { ok: false; retryAfterSec: number };

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateResult {
  const w = buckets.get(key);
  if (!w || w.resetAt <= now) {
    if (buckets.size >= MAX_KEYS) sweep(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }
  if (w.count >= limit) return { ok: false, retryAfterSec: Math.ceil((w.resetAt - now) / 1000) };
  w.count += 1;
  return { ok: true };
}

function sweep(now: number) {
  for (const [k, w] of buckets) if (w.resetAt <= now) buckets.delete(k);
  // Masih penuh (serangan banyak IP): buang yang paling lama masuk.
  while (buckets.size >= MAX_KEYS) {
    const first = buckets.keys().next();
    if (first.done) break;
    buckets.delete(first.value);
  }
}

/** IP klien dari header proxy (hosting di belakang reverse proxy — OI-09). */
export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim() || "unknown";
  return headers.get("x-real-ip")?.trim() || "unknown";
}

/** Hanya untuk tes. */
export function resetRateLimits() {
  buckets.clear();
}
