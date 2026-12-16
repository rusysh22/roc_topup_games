import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { checkAccount } from "@/server/fulfillment/account-check";
import { clientIp, rateLimit } from "@/server/rate-limit";

/**
 * POST /api/account-check — cek nickname akun game (02 CHK-03).
 * Publik, rate limit 20/menit per IP (05 §cek ID), input divalidasi Zod di boundary (04 DO-8).
 * Respons hanya status + nickname; tidak pernah respons mentah supplier.
 */
export const dynamic = "force-dynamic";

const body = z.object({
  game: z.string().trim().min(1).max(80),
  account: z
    .record(z.string().max(32), z.string().max(128))
    .refine((r) => Object.keys(r).length <= 8),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest) {
  const limit = rateLimit(`account-check:${clientIp(req.headers)}`, 20, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { status: "RATE_LIMITED" },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfterSec) } },
    );
  }

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  const result = await checkAccount(parsed.data.game, parsed.data.account);
  return NextResponse.json(result, { headers: NO_STORE });
}
