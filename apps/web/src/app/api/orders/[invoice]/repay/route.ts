import { createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { LOCALES } from "@/i18n/config";
import { resolveAuthSecret } from "@/lib/auth/secret";
import { dispatchDueOutboxJobs } from "@/server/fulfillment/engine";
import { createOrder } from "@/server/orders/create";
import { db } from "@/server/db";
import { checkOrderRateLimits } from "@/server/orders/rate-limit";
import { verifyOrderToken } from "@/server/orders/tokens";
import { clientIp } from "@/server/client-ip";
import { reportRequest } from "@/server/security/events";

/**
 * POST /api/orders/[invoice]/repay — bayar ulang order yang kedaluwarsa (feedback R11).
 *
 * Order lama TIDAK dihidupkan kembali (status EXPIRED tetap final di state machine). Server
 * membuat order BARU dengan item, akun game, kontak & metode yang sama lewat `createOrder()`,
 * sehingga harga dihitung & dikunci ulang saat ini. Promo & poin tidak terbawa (kuota/poin order
 * lama sudah dilepas). Idempoten per order lama: klik berulang menghasilkan order baru yang sama.
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  token: z.string().min(1).max(256),
  locale: z.enum(LOCALES),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest, ctx: { params: Promise<{ invoice: string }> }) {
  const ip = clientIp(req.headers);
  const limit = checkOrderRateLimits(ip);
  if (!limit.ok) {
    return NextResponse.json(
      { status: "RATE_LIMITED" },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfterSec) } },
    );
  }

  const { invoice } = await ctx.params;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  const order = await db.order.findUnique({
    where: { invoice },
    select: {
      status: true,
      publicTokenHash: true,
      userId: true,
      phone: true,
      email: true,
      channel: true,
      lines: {
        take: 1,
        select: {
          accountData: true,
          sku: { select: { code: true } },
          game: { select: { slug: true } },
        },
      },
      payments: { orderBy: { createdAt: "desc" }, take: 1, select: { methodCode: true } },
    },
  });
  if (!order || !verifyOrderToken(parsed.data.token, order.publicTokenHash)) {
    reportRequest("ORDER_TOKEN_INVALID", req.headers, "order");
    return NextResponse.json({ status: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  }
  const line = order.lines[0];
  const methodCode = order.payments[0]?.methodCode;
  if (order.status !== "EXPIRED" || order.channel !== "WEB" || !line || !methodCode) {
    return NextResponse.json({ status: "NOT_REPAYABLE" }, { status: 409, headers: NO_STORE });
  }

  const account: Record<string, string> = {};
  if (line.accountData && typeof line.accountData === "object" && !Array.isArray(line.accountData))
    for (const [k, v] of Object.entries(line.accountData as Record<string, unknown>))
      if (typeof v === "string" || typeof v === "number") account[k] = String(v);

  // Kunci idempoten deterministik dari invoice lama, ber-HMAC rahasia server agar tidak bisa
  // ditebak & "diduduki" lebih dulu lewat POST /api/orders (16–64 karakter).
  const idempotencyKey = `repay-${createHmac("sha256", resolveAuthSecret())
    .update(`repay:${invoice}`)
    .digest("hex")
    .slice(0, 40)}`;

  const result = await createOrder({
    gameSlug: line.game.slug,
    skuCode: line.sku.code,
    methodCode,
    account,
    whatsapp: order.phone,
    email: order.email,
    locale: parsed.data.locale,
    idempotencyKey,
    ip,
    userId: order.userId ?? undefined,
  });

  if (!result.ok) {
    // Mis. captcha wajib, harga/metode tidak tersedia: klien jatuh ke "Pesan lagi" (form terisi).
    return NextResponse.json(
      { status: result.code, game: line.game.slug },
      { status: result.httpStatus, headers: NO_STORE },
    );
  }

  if (!result.idempotent && process.env.VITEST !== "true") {
    setTimeout(() => {
      void dispatchDueOutboxJobs().catch((err) => {
        console.error("repay outbox dispatch error:", err);
      });
    }, 300);
  }

  return NextResponse.json(
    {
      status: "CREATED",
      invoice: result.invoice,
      redirectUrl: `/${parsed.data.locale}/order/${result.invoice}?t=${encodeURIComponent(result.token)}`,
    },
    { status: 201, headers: NO_STORE },
  );
}
