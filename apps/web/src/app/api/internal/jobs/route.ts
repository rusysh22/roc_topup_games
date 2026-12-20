import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { resolveAuthSecret } from "@/lib/auth/secret";
import { dispatchDueOutboxJobs } from "@/server/fulfillment/engine";
import { runPaymentReminders } from "@/server/notifications/service";
import { syncAllSupplierPrices } from "@/server/fulfillment/sync";
import { expireDueOrders, reconcilePendingPayments } from "@/server/orders/jobs";
import { expireDuePoints } from "@/server/points/ledger";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  job: z.enum([
    "expire-order",
    "reconcile-payment",
    "dispatch-outbox",
    "sync-prices",
    "expire-points",
    "payment-reminder",
  ]),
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
  if (parsed.data.job === "dispatch-outbox") {
    return NextResponse.json({ ok: true, ...(await dispatchDueOutboxJobs()) });
  }
  if (parsed.data.job === "sync-prices") {
    return NextResponse.json({ ok: true, ...(await syncAllSupplierPrices()) });
  }
  if (parsed.data.job === "expire-points") {
    return NextResponse.json({ ok: true, ...(await expireDuePoints()) });
  }
  if (parsed.data.job === "payment-reminder") {
    return NextResponse.json({ ok: true, ...(await runPaymentReminders()) });
  }
  return NextResponse.json({ ok: true, ...(await reconcilePendingPayments()) });
}
