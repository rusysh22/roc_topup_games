import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { db } from "@/server/db";
import { verifyOrderToken } from "@/server/orders/tokens";
import { dispatchDueOutboxJobs } from "@/server/fulfillment/engine";
import { processPaymentWebhook } from "@/server/orders/webhook";
import { signSandboxWebhook } from "@/server/payments/sandbox-fake";
import { sandboxMode } from "@/server/sandbox";

/**
 * Simulasi pembayaran SANDBOX_FAKE — 10 §1.2, 12 BATCH 05.
 * HANYA aktif di luar production (`NODE_ENV !== "production"`) atau `SANDBOX_MODE=1`.
 * Mengirim payload bertanda tangan ke alur webhook nyata agar seluruh jalur terverifikasi.
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  token: z.string().min(1),
  outcome: z.enum(["PAID", "MISMATCH", "EXPIRED"]).default("PAID"),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest, ctx: { params: Promise<{ invoice: string }> }) {
  if (process.env.NODE_ENV === "production" && !sandboxMode()) {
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
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!order || !verifyOrderToken(parsed.data.token, order.publicTokenHash)) {
    return NextResponse.json({ status: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  }

  const payment = order.payments[0];
  if (!payment || payment.gateway !== "SANDBOX_FAKE" || !payment.gatewayRef) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  const paidAmount =
    parsed.data.outcome === "MISMATCH" ? (order.total + 1_000n).toString() : order.total.toString();
  const payload = JSON.stringify({
    eventId: `sim-${randomUUID()}`,
    gatewayRef: payment.gatewayRef,
    status: parsed.data.outcome === "EXPIRED" ? "EXPIRED" : "PAID",
    paidAmount,
    paidAt: new Date().toISOString(),
  });
  const rawBody = Buffer.from(payload, "utf8");
  const headers = new Headers({
    "content-type": "application/json",
    "x-sandbox-signature": signSandboxWebhook(rawBody),
  });

  const outcome = await processPaymentWebhook("SANDBOX_FAKE", rawBody, headers);
  if (!outcome.ok) {
    return NextResponse.json(
      { status: outcome.code },
      { status: outcome.httpStatus, headers: NO_STORE },
    );
  }

  // Picu dispatcher outbox 1.2 detik setelah pembayaran agar UI status PAID sempat tampil
  // sebelum bertransisi otomatis ke PROCESSING / SUCCESS / MANUAL_QUEUE di dev.
  if (outcome.status === "PAID" && process.env.VITEST !== "true") {
    setTimeout(() => {
      void dispatchDueOutboxJobs().catch((err) => {
        console.error("simulate-pay outbox dispatch error:", err);
      });
    }, 1200);
  }

  return NextResponse.json(
    { status: "OK", result: outcome.status ?? "OK" },
    { status: 200, headers: NO_STORE },
  );
}
