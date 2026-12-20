import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { db } from "@/server/db";
import { dispatchDueOutboxJobs, processSupplierCallback } from "@/server/fulfillment/engine";
import { signSandboxSupplierCallback } from "@/server/fulfillment/sandbox-fake";
import { verifyOrderToken } from "@/server/orders/tokens";

/**
 * Simulasi callback / dispatch fulfillment SANDBOX_FAKE — non-production ONLY.
 * Memungkinkan pengujian alur PENDING → callback dan pengisian outbox tanpa menunggu cron.
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  token: z.string().min(1),
  action: z
    .enum(["CALLBACK_SUCCESS", "CALLBACK_FAILED", "DISPATCH_OUTBOX"])
    .default("CALLBACK_SUCCESS"),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest, ctx: { params: Promise<{ invoice: string }> }) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ status: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  }

  const { invoice } = await ctx.params;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  const order = await db.order.findUnique({
    where: { invoice },
    include: {
      lines: {
        take: 1,
        include: {
          fulfillments: {
            orderBy: { createdAt: "desc" },
            take: 1,
            include: { supplier: { select: { adapter: true } } },
          },
        },
      },
    },
  });
  if (!order || !verifyOrderToken(parsed.data.token, order.publicTokenHash)) {
    return NextResponse.json({ status: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  }

  if (parsed.data.action === "DISPATCH_OUTBOX") {
    const dispatched = await dispatchDueOutboxJobs();
    return NextResponse.json({ ok: true, ...dispatched }, { status: 200, headers: NO_STORE });
  }

  let fulfillment = order.lines[0]?.fulfillments[0];
  if (!fulfillment) {
    await dispatchDueOutboxJobs();
    const refreshed = await db.orderLine.findFirst({
      where: { orderId: order.id },
      include: {
        fulfillments: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { supplier: { select: { adapter: true } } },
        },
      },
    });
    fulfillment = refreshed?.fulfillments[0];
  }

  if (
    !fulfillment ||
    fulfillment.status !== "SENT" ||
    fulfillment.supplier?.adapter !== "SANDBOX_FAKE"
  ) {
    return NextResponse.json(
      { status: "NO_PENDING_SANDBOX_FULFILLMENT" },
      { status: 400, headers: NO_STORE },
    );
  }

  const failed = parsed.data.action === "CALLBACK_FAILED";
  const payload = JSON.stringify({
    eventId: `sim-cb-${randomUUID()}`,
    ref: fulfillment.attemptRef,
    supplierRef: fulfillment.supplierRef || `SBXSP-${fulfillment.attemptRef}`,
    status: failed ? "FAILED" : "SUCCESS",
    ...(failed
      ? { errorKind: "FINAL", message: "Simulasi gagal dari supplier sandbox." }
      : { serial: `SN-CB-${fulfillment.id.slice(-8).toUpperCase()}` }),
  });
  const rawBody = Buffer.from(payload, "utf8");
  const headers = new Headers({
    "content-type": "application/json",
    "x-sandbox-signature": signSandboxSupplierCallback(rawBody),
  });

  const outcome = await processSupplierCallback("SANDBOX_FAKE", rawBody, headers);
  if (!outcome.ok) {
    return NextResponse.json(
      { status: outcome.code },
      { status: outcome.httpStatus, headers: NO_STORE },
    );
  }
  await dispatchDueOutboxJobs().catch(() => undefined);
  return NextResponse.json(
    { ok: true, status: outcome.status ?? "OK" },
    { status: 200, headers: NO_STORE },
  );
}
