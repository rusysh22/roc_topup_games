import { LOCALES } from "@/i18n/config";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { isValidEmail } from "@/lib/checkout/account";
import { dispatchDueOutboxJobs } from "@/server/fulfillment/engine";
import { createOrder } from "@/server/orders/create";
import { checkOrderRateLimits } from "@/server/orders/rate-limit";
import { clientIp } from "@/server/client-ip";
import { reportRequest } from "@/server/security/events";
import { currentUser } from "@/server/user-session";

/**
 * POST /api/orders — buat order + charge gateway (02 CHK-21, Batch 05/07).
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
  // WhatsApp opsional (digit E.164 tanpa "+"; +62 = 628…); email wajib (feedback klien).
  whatsapp: z
    .string()
    .regex(/^[1-9]\d{7,14}$/)
    .refine((v) => !v.startsWith("62") || /^628\d{8,11}$/.test(v))
    .optional(),
  email: z.string().trim().min(3).max(254),
  locale: z.enum(LOCALES),
  expectedTotal: z.string().regex(/^\d+$/).optional(),
  pointsUsed: z.number().int().min(0).max(10_000_000).optional(),
  promoCode: z.string().trim().max(40).optional(),
  turnstileToken: z.string().trim().max(2048).optional(),
  pin: z.string().trim().max(12).optional(),
  pinConfirm: z.string().trim().max(12).optional(),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  const ipLimit = checkOrderRateLimits(ip);
  if (!ipLimit.ok) {
    reportRequest("RATE_LIMITED", req.headers, "orders");
    return NextResponse.json(
      { status: "RATE_LIMITED" },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(ipLimit.retryAfterSec) } },
    );
  }

  const key = req.headers.get("idempotency-key")?.trim() ?? "";
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || key.length < 16 || key.length > 64) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }
  if (!isValidEmail(parsed.data.email)) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  const waLimit = checkOrderRateLimits(ip, parsed.data.whatsapp ?? parsed.data.email.toLowerCase());
  if (!waLimit.ok) {
    reportRequest("RATE_LIMITED", req.headers, "orders");
    return NextResponse.json(
      { status: "RATE_LIMITED" },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(waLimit.retryAfterSec) } },
    );
  }

  const viewer = await currentUser().catch(() => null);
  const result = await createOrder({
    gameSlug: parsed.data.game,
    skuCode: parsed.data.sku,
    methodCode: parsed.data.method,
    account: parsed.data.account,
    whatsapp: parsed.data.whatsapp ?? "",
    email: parsed.data.email,
    locale: parsed.data.locale,
    idempotencyKey: key,
    ip,
    userId: viewer?.id,
    expectedTotal:
      parsed.data.expectedTotal !== undefined ? BigInt(parsed.data.expectedTotal) : undefined,
    pointsUsed: parsed.data.pointsUsed,
    promoCode: parsed.data.promoCode,
    turnstileToken: parsed.data.turnstileToken,
    pin: parsed.data.pin,
    pinConfirm: parsed.data.pinConfirm,
  });

  if (!result.ok) {
    if (result.code === "BLOCKED") reportRequest("BLACKLIST_BLOCKED", req.headers, "orders");
    if (result.code === "PIN_WRONG") reportRequest("PIN_FAILED", req.headers, "orders");
    if (result.code === "PIN_LOCKED") reportRequest("PIN_LOCKED", req.headers, "orders");
    if (result.code.startsWith("TURNSTILE") || result.code.startsWith("CAPTCHA")) {
      reportRequest("CAPTCHA_FAILED", req.headers, "orders");
    }
  }
  if (!result.ok) {
    return NextResponse.json(
      {
        status: result.code,
        ...(result.currentTotal !== undefined && { currentTotal: result.currentTotal }),
        ...(result.attemptsLeft !== undefined && { attemptsLeft: result.attemptsLeft }),
        ...(result.lockedUntil !== undefined && { lockedUntil: result.lockedUntil }),
        ...(result.pinError !== undefined && { pinError: result.pinError }),
      },
      { status: result.httpStatus, headers: NO_STORE },
    );
  }

  if (!result.idempotent && process.env.VITEST !== "true") {
    const delayMs = result.paidImmediately ? 1200 : 300;
    setTimeout(() => {
      void dispatchDueOutboxJobs().catch((err) => {
        console.error("order outbox dispatch error:", err);
      });
    }, delayMs);
  }

  return NextResponse.json(
    {
      status: "CREATED",
      invoice: result.invoice,
      token: result.token,
      total: result.total,
      expiresAt: result.expiresAt,
      redirectUrl: `/${parsed.data.locale}/order/${result.invoice}?t=${encodeURIComponent(result.token)}`,
    },
    { status: result.idempotent ? 200 : 201, headers: NO_STORE },
  );
}
