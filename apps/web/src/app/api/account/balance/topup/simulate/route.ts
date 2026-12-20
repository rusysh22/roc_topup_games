import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { db } from "@/server/db";
import { processPaymentWebhook } from "@/server/orders/webhook";
import { signSandboxWebhook } from "@/server/payments/sandbox-fake";
import { currentSession } from "@/server/user-session";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  kind: z.enum(["TOPUP", "RESELLER"]).default("TOPUP"),
  id: z.string().min(1).max(64),
  outcome: z.enum(["PAID", "EXPIRED"]).default("PAID"),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ status: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  }
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ status: "UNAUTHORIZED" }, { status: 401, headers: NO_STORE });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  let gatewayRef: string | null = null;
  let gateway: string | null = null;
  let paidAmount = "0";

  if (parsed.data.kind === "TOPUP") {
    const topup = await db.walletTopup.findFirst({
      where: { id: parsed.data.id, userId: session.user.id },
    });
    if (!topup) {
      return NextResponse.json({ status: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
    }
    gateway = topup.gateway;
    gatewayRef = topup.gatewayRef;
    paidAmount = topup.total.toString();
  } else {
    const app = await db.resellerApplication.findFirst({
      where: { id: parsed.data.id, userId: session.user.id },
    });
    if (!app) {
      return NextResponse.json({ status: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
    }
    gateway = app.gateway;
    gatewayRef = app.gatewayRef;
    paidAmount = app.feeAmount.toString();
  }

  if (gateway !== "SANDBOX_FAKE" || !gatewayRef) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  const payload = JSON.stringify({
    eventId: `sim-${randomUUID()}`,
    gatewayRef,
    status: parsed.data.outcome,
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
  return NextResponse.json(
    { status: "OK", result: outcome.status ?? "OK" },
    { status: 200, headers: NO_STORE },
  );
}
