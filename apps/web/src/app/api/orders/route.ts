import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, rateLimit } from "@/server/rate-limit";

/**
 * POST /api/orders — buat order (02 CHK-21). BELUM DIIMPLEMENTASI: order engine, penguncian harga,
 * dan pembayaran datang di Batch 05. Sampai itu endpoint ini JUJUR membalas 501 NOT_IMPLEMENTED
 * setelah validasi boundary — tidak membuat order, tidak menagih, tidak pernah "sukses palsu"
 * (04 DON'T-13). Rate limit & bentuk body sudah sesuai kontrak agar klien tidak berubah nanti.
 */
export const dynamic = "force-dynamic";

const body = z.object({
  game: z.string().trim().min(1).max(80),
  sku: z.string().trim().min(1).max(64),
  method: z.string().trim().min(1).max(32),
  account: z
    .record(z.string().max(32), z.string().max(128))
    .refine((r) => Object.keys(r).length <= 8),
  whatsapp: z.string().regex(/^628\d{8,11}$/),
  email: z.string().trim().max(254).optional(),
  locale: z.enum(["id", "en"]),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest) {
  const limit = rateLimit(`orders:${clientIp(req.headers)}`, 10, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { status: "RATE_LIMITED" },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfterSec) } },
    );
  }

  const key = req.headers.get("idempotency-key") ?? "";
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || key.length < 16 || key.length > 64) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  return NextResponse.json({ status: "NOT_IMPLEMENTED" }, { status: 501, headers: NO_STORE });
}
