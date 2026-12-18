import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { isValidEmail } from "@/lib/checkout/account";
import { createOrder } from "@/server/orders/create";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { currentUser } from "@/server/user-session";

/**
 * POST /api/orders — buat order + charge gateway (02 CHK-21, Batch 05).
 * Idempotency-Key wajib (16–64 karakter); harga dikunci di server.
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  game: z.string().trim().min(1).max(80),
  sku: z.string().trim().min(1).max(64),
  method: z.string().trim().min(1).max(32),
  account: z
    .record(z.string().max(32), z.string().max(128))
    .refine((r) => Object.keys(r).length <= 8),
  whatsapp: z.string().regex(/^628\d{8,11}$/),
  email: z.string().trim().max(254).optional(),
  locale: z.enum(["id", "en"]),
  expectedTotal: z.string().regex(/^\d+$/).optional(),
  turnstileToken: z.string().trim().max(2048).optional(),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  const limit = rateLimit(`orders:${ip}`, 10, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { status: "RATE_LIMITED" },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfterSec) } },
    );
  }

  const key = req.headers.get("idempotency-key")?.trim() ?? "";
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || key.length < 16 || key.length > 64) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }
  if (parsed.data.email && !isValidEmail(parsed.data.email)) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  const viewer = await currentUser().catch(() => null);
  const result = await createOrder({
    gameSlug: parsed.data.game,
    skuCode: parsed.data.sku,
    methodCode: parsed.data.method,
    account: parsed.data.account,
    whatsapp: parsed.data.whatsapp,
    email: parsed.data.email,
    locale: parsed.data.locale,
    idempotencyKey: key,
    ip,
    userId: viewer?.id,
    expectedTotal:
      parsed.data.expectedTotal !== undefined ? BigInt(parsed.data.expectedTotal) : undefined,
    turnstileToken: parsed.data.turnstileToken,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        status: result.code,
        ...(result.currentTotal !== undefined && { currentTotal: result.currentTotal }),
      },
      { status: result.httpStatus, headers: NO_STORE },
    );
  }

  return NextResponse.json(
    {
      status: "CREATED",
      invoice: result.invoice,
      token: result.token,
      total: result.total,
      expiresAt: result.expiresAt,
      idempotent: result.idempotent,
    },
    { status: result.idempotent ? 200 : 201, headers: NO_STORE },
  );
}
