import { NextResponse, type NextRequest } from "next/server";

import { getPublicOrderByInvoiceAndToken } from "@/server/orders/queries";
import { limitRequest } from "@/server/security/limit-request";
import { RefundRequestError, submitRefundRequest } from "@/server/refunds/service";
import { UploadError } from "@/server/storage";

/** POST /api/orders/[invoice]/refund — pembeli mengajukan refund (multipart, D-068). */
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };
/** Gambar maks 2 MB + isian teks. */
const MAX_BODY_BYTES = 2.5 * 1024 * 1024;

const HTTP_STATUS: Partial<Record<RefundRequestError["code"], number>> = {
  ORDER_NOT_FOUND: 404,
  ALREADY_REQUESTED: 409,
  NOT_ELIGIBLE: 409,
};

function reply(code: string, status: number, headers: Record<string, string> = {}) {
  return NextResponse.json({ ok: false, code }, { status, headers: { ...NO_STORE, ...headers } });
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ invoice: string }> }) {
  const limit = limitRequest(req, "refund", 10, 3600_000);
  if (!limit.ok) return reply("RATE_LIMITED", 429, { "retry-after": String(limit.retryAfterSec) });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return reply("TOO_LARGE", 413);
  }

  const { invoice } = await ctx.params;
  const form = await req.formData().catch(() => null);
  if (!form) return reply("BAD_REQUEST", 400);
  const text = (key: string) => {
    const v = form.get(key);
    return typeof v === "string" ? v : "";
  };
  const evidence = form.get("evidence");
  const token = text("token");

  try {
    await submitRefundRequest({
      invoice,
      token,
      reason: text("reason"),
      note: text("note"),
      evidence: evidence instanceof File ? evidence : null,
      payoutChannel: text("payoutChannel"),
      payoutName: text("payoutName"),
      payoutNumber: text("payoutNumber"),
      phone: text("phone"),
      email: text("email"),
    });
  } catch (err) {
    if (err instanceof RefundRequestError) return reply(err.code, HTTP_STATUS[err.code] ?? 400);
    if (err instanceof UploadError) return reply(err.code, 400);
    throw err;
  }
  return NextResponse.json(
    { ok: true, order: await getPublicOrderByInvoiceAndToken(invoice, token) },
    { status: 201, headers: NO_STORE },
  );
}
