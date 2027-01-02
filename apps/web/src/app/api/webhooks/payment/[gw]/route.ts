import { NextResponse, type NextRequest } from "next/server";

import { processPaymentWebhook } from "@/server/orders/webhook";
import { reportRequest } from "@/server/security/events";

/**
 * Webhook payment gateway (05 §5, 10 §1.3).
 * Signature diverifikasi dari raw body; respons < 2 detik; duplikat dibalas 200.
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest, ctx: { params: Promise<{ gw: string }> }) {
  const { gw } = await ctx.params;
  const rawBody = Buffer.from(await req.arrayBuffer());
  const result = await processPaymentWebhook(gw, rawBody, req.headers);
  if (!result.ok) {
    reportRequest("WEBHOOK_REJECTED", req.headers, `webhook:payment:${gw}`, result.code);
    return NextResponse.json(
      { status: result.code },
      { status: result.httpStatus, headers: NO_STORE },
    );
  }
  return NextResponse.json(
    { ok: true, duplicate: result.duplicate, ...(result.status && { status: result.status }) },
    { status: 200, headers: NO_STORE },
  );
}
