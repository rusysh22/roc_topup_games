import { z } from "zod";

import { db } from "@/server/db";
import { dispatchDueOutboxJobs } from "@/server/fulfillment/engine";
import { createOrder } from "@/server/orders/create";
import { apiOrderView } from "@/server/reseller/api";
import { apiError, apiJson, withApiCaller } from "@/server/reseller/api-http";

const bodySchema = z.object({
  ref_id: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._:-]{3,64}$/),
  game: z.string().trim().min(1).max(80),
  sku: z.string().trim().min(1).max(64),
  account: z
    .record(z.string().max(32), z.string().max(128))
    .refine((r) => Object.keys(r).length <= 8),
});

/**
 * POST /api/v1/reseller/orders — buat order & bayar dengan saldo (D-042).
 * Idempoten per `ref_id`: kirim ulang `ref_id` yang sama → order yang sama (HTTP 200).
 */
export async function POST(req: Request) {
  const auth = await withApiCaller(req);
  if ("response" in auth) return auth.response;
  const { caller, ip } = auth;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError(400, "BAD_REQUEST");

  const method = await db.paymentMethod.findFirst({
    where: { group: "BALANCE", active: true },
    select: { code: true },
  });
  if (!method) return apiError(503, "BALANCE_METHOD_UNAVAILABLE");

  const result = await createOrder({
    gameSlug: parsed.data.game,
    skuCode: parsed.data.sku,
    methodCode: method.code,
    account: parsed.data.account,
    whatsapp: caller.phone,
    email: caller.email,
    locale: "id",
    idempotencyKey: `api:${caller.userId}:${parsed.data.ref_id}`,
    ip,
    userId: caller.userId,
    channel: "API",
    externalRef: parsed.data.ref_id,
  });

  if (!result.ok) return apiError(result.httpStatus, result.code);

  if (!result.idempotent && process.env.VITEST !== "true") {
    setTimeout(() => {
      void dispatchDueOutboxJobs().catch((err) => {
        console.error("api order outbox dispatch error:", err);
      });
    }, 1200);
  }

  const view = await apiOrderView({ invoice: result.invoice, userId: caller.userId });
  return apiJson({ success: true, data: view }, result.idempotent ? 200 : 201);
}
