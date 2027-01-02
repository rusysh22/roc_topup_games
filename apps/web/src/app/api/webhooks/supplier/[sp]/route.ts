import { NextResponse, type NextRequest } from "next/server";

import { processSupplierCallback } from "@/server/fulfillment/engine";
import { reportRequest } from "@/server/security/events";

/**
 * Webhook callback dari supplier (05 §5, 10 §2.3).
 * Signature diverifikasi dari raw body; duplikat dibalas 200 idempoten.
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest, ctx: { params: Promise<{ sp: string }> }) {
  const { sp } = await ctx.params;
  const rawBody = Buffer.from(await req.arrayBuffer());
  const result = await processSupplierCallback(sp, rawBody, req.headers);
  if (!result.ok) {
    reportRequest("WEBHOOK_REJECTED", req.headers, `webhook:supplier:${sp}`, result.code);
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
