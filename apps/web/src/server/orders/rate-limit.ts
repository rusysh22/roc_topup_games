import "server-only";

import { rateLimit, type RateResult } from "../rate-limit";

const DEFAULT_WINDOW_MS = 10 * 60_000;

/**
 * Rate limit pembuatan order (PRD §7.8):
 * 10/10 menit per IP dan per nomor WhatsApp (dapat dikonfigurasi via env).
 * Di luar production batas WA memakai fallback longgar kecuali env diset eksplisit
 * agar rangkaian E2E paralel dengan nomor uji bersama tidak saling memblokir.
 */
export function checkOrderRateLimits(
  ip: string,
  whatsapp?: string,
  now = Date.now(),
  env: NodeJS.ProcessEnv = process.env,
): RateResult {
  const windowMs = Math.max(10_000, Number(env.ORDER_RATE_LIMIT_WINDOW_MS) || DEFAULT_WINDOW_MS);
  const ipMax = Math.max(1, Number(env.ORDER_RATE_LIMIT_MAX) || 10);
  const ipRes = rateLimit(`orders:ip:${ip}`, ipMax, windowMs, now);
  if (!ipRes.ok) return ipRes;

  if (whatsapp) {
    const defaultWaMax = env.NODE_ENV === "production" ? 10 : 1000;
    const waMax = Math.max(1, Number(env.ORDER_RATE_LIMIT_WA_MAX) || defaultWaMax);
    return rateLimit(`orders:wa:${whatsapp}`, waMax, windowMs, now);
  }
  return { ok: true };
}
