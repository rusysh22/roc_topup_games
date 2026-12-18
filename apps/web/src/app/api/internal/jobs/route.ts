import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { resolveAuthSecret } from "@/lib/auth/secret";
import { expireDueOrders, reconcilePendingPayments } from "@/server/orders/jobs";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  job: z.enum(["expire-order", "reconcile-payment"]),
});

function authorized(req: NextRequest): boolean {
  const expected = process.env.WORKER_SECRET || `worker:${resolveAuthSecret()}`;
  const given = req.headers.get("x-worker-secret") ?? "";
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ status: "UNAUTHORIZED" }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400 });
  }
  if (parsed.data.job === "expire-order") {
    return NextResponse.json({ ok: true, ...(await expireDueOrders()) });
  }
  return NextResponse.json({ ok: true, ...(await reconcilePendingPayments()) });
}
