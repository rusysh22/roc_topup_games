import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { resolveAuthSecret } from "@/lib/auth/secret";
import { dispatchDueOutboxJobs } from "@/server/fulfillment/engine";
import { runPaymentReminders } from "@/server/notifications/service";
import { syncAllSupplierPrices } from "@/server/fulfillment/sync";
import { runIntegrityCheck } from "@/server/integrity/verify";
import { sealNewRows } from "@/server/integrity/seal";
import {
  expireDueOrders,
  reconcilePendingPayments,
  recoverStuckOrders,
} from "@/server/orders/jobs";
import { expireDuePoints } from "@/server/points/ledger";
import { cleanOldHistory } from "@/server/security/retention";
import { reportRequest } from "@/server/security/events";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  job: z.enum([
    "expire-order",
    "reconcile-payment",
    "dispatch-outbox",
    "sync-prices",
    "expire-points",
    "payment-reminder",
    "seal-data",
    "verify-data",
    "recover-orders",
    "clean-history",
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
    reportRequest("WORKER_SECRET_REJECTED", req.headers, "internal:jobs");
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
  if (parsed.data.job === "recover-orders") {
    return NextResponse.json({ ok: true, ...(await recoverStuckOrders()) });
  }
  if (parsed.data.job === "seal-data") {
    return NextResponse.json({ ok: true, ...(await sealNewRows()) });
  }
  if (parsed.data.job === "verify-data") {
    const check = await runIntegrityCheck("job:verify-data");
    return NextResponse.json({
      ok: true,
      passed: check.ok,
      issues: check.issueCount,
      headSeq: check.headSeq,
      headHash: check.headHash,
    });
  }
  if (parsed.data.job === "clean-history") {
    return NextResponse.json({ ok: true, ...(await cleanOldHistory()) });
  }
  return NextResponse.json({ ok: true, ...(await reconcilePendingPayments()) });
}
