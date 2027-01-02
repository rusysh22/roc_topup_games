import "server-only";

import { clientIp } from "../client-ip";
import { rateLimit, type RateResult } from "../rate-limit";

import { reportRequest } from "./events";

/**
 * Batas per IP untuk endpoint publik; yang melewati batas tercatat di riwayat keamanan.
 * `scope` memisahkan hitungan per pengguna bila perlu.
 */
export function limitRequest(
  req: { headers: Headers; method?: string },
  label: string,
  limit: number,
  windowMs: number,
  scope = "",
): RateResult {
  const res = rateLimit(`${label}:${scope}:${clientIp(req.headers)}`, limit, windowMs);
  if (!res.ok) reportRequest("RATE_LIMITED", req.headers, label, "", req.method);
  return res;
}
