import { LOCALES } from "@/i18n/config";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { db } from "@/server/db";
import { deriveOrderToken, verifyOrderToken } from "@/server/orders/tokens";
import { limitRequest } from "@/server/security/limit-request";
import { reportRequest } from "@/server/security/events";

/**
 * POST /api/track — lacak pesanan tamu lewat nomor invoice + 4 digit akhir WhatsApp atau email
 * pesanan (TRK-01/02; WhatsApp opsional sejak feedback klien).
 * Batas 10 percobaan/jam/IP; galat seragam 404 NOT_FOUND tanpa membocorkan eksistensi invoice.
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  invoice: z.string().trim().min(4).max(40),
  // 4 digit akhir WhatsApp, atau email pesanan (WhatsApp opsional sejak feedback klien).
  last4: z.union([
    z
      .string()
      .trim()
      .regex(/^\d{4}$/),
    z.string().trim().toLowerCase().email().max(254),
  ]),
  locale: z.enum(LOCALES).optional(),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest) {
  const limit = limitRequest(req, "track", 10, 3_600_000);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED" },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfterSec) } },
    );
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "BAD_REQUEST" },
      { status: 400, headers: NO_STORE },
    );
  }

  const invoice = parsed.data.invoice.toUpperCase();
  const locale = parsed.data.locale ?? "id";

  const order = await db.order.findUnique({
    where: { invoice },
    select: {
      invoice: true,
      phone: true,
      email: true,
      idempotencyKey: true,
      publicTokenHash: true,
    },
  });

  const proof = parsed.data.last4;
  const last4Phone = order ? order.phone.replace(/\D/g, "").slice(-4) : "";
  const matches =
    order !== null &&
    (proof.includes("@")
      ? order.email.trim().toLowerCase() === proof
      : last4Phone.length === 4 && last4Phone === proof);
  if (!order || !matches) {
    reportRequest("ORDER_TOKEN_INVALID", req.headers, "track");
    return NextResponse.json({ ok: false, code: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  }

  const token = deriveOrderToken(order.idempotencyKey);
  if (!verifyOrderToken(token, order.publicTokenHash)) {
    return NextResponse.json({ ok: false, code: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json(
    {
      ok: true,
      invoice: order.invoice,
      redirectUrl: `/${locale}/order/${encodeURIComponent(order.invoice)}?t=${encodeURIComponent(token)}`,
    },
    { status: 200, headers: NO_STORE },
  );
}
