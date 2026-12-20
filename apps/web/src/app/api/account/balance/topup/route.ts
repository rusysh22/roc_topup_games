import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, rateLimit } from "@/server/rate-limit";
import { currentSession } from "@/server/user-session";
import { createWalletTopup } from "@/server/wallet/topup";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  methodCode: z.string().trim().min(1).max(40),
  amount: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]),
});

const NO_STORE = { "cache-control": "no-store" };

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ status: "FORBIDDEN" }, { status: 403, headers: NO_STORE });
  }
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ status: "UNAUTHORIZED" }, { status: 401, headers: NO_STORE });
  }

  const limit = rateLimit(`wallet-topup:${session.user.id}:${clientIp(req.headers)}`, 15, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ status: "RATE_LIMITED" }, { status: 429, headers: NO_STORE });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  const amount = BigInt(parsed.data.amount);
  const res = await createWalletTopup({
    userId: session.user.id,
    methodCode: parsed.data.methodCode,
    amount,
  });

  if (!res.ok) {
    return NextResponse.json({ status: res.code }, { status: res.httpStatus, headers: NO_STORE });
  }
  return NextResponse.json(res, { status: 201, headers: NO_STORE });
}
