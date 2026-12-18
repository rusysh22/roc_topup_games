import "server-only";

import { randomBytes } from "node:crypto";

import type { Prisma } from "@/generated/prisma/client";
import { validateAccount, type AccountFieldRule } from "@/lib/checkout/account";
import { quoteMethod, type PayMethod } from "@/lib/checkout/totals";

import { readFields } from "../catalog/account-schemas";
import { db } from "../db";
import { verifyTurnstile } from "../fraud/turnstile";
import { checkAccount } from "../fulfillment/account-check";
import { getPaymentGateway } from "../payments/registry";

import { transitionOrder } from "./state-machine";
import { deriveOrderToken, hashOrderToken } from "./tokens";

export type CreateOrderInput = {
  gameSlug: string;
  skuCode: string;
  methodCode: string;
  account: Record<string, unknown>;
  whatsapp: string;
  email?: string;
  locale: "id" | "en";
  idempotencyKey: string;
  ip: string;
  userId?: string;
  expectedTotal?: bigint;
  turnstileToken?: string;
};

export type CreateOrderResult =
  | {
      ok: true;
      idempotent: boolean;
      invoice: string;
      token: string;
      total: string;
      expiresAt: string;
    }
  | {
      ok: false;
      httpStatus: 400 | 409 | 502;
      code:
        | "CAPTCHA_REQUIRED"
        | "CAPTCHA_FAILED"
        | "GAME_NOT_FOUND"
        | "SKU_NOT_FOUND"
        | "INVALID_ACCOUNT"
        | "METHOD_NOT_FOUND"
        | "AMOUNT_OUT_OF_RANGE"
        | "PRICE_CHANGED"
        | "GATEWAY_UNAVAILABLE"
        | "GATEWAY_ERROR";
      currentTotal?: string;
    };

function generateInvoice(now = new Date()): string {
  const y = String(now.getUTCFullYear()).slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = randomBytes(4).toString("hex").toUpperCase();
  return `INV-${y}${m}${d}${rand}`;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002"
  );
}

/**
 * Buat order baru (02 CHK-21, 10 §1.3):
 * - Idempotent berdasarkan `idempotencyKey` (aman untuk 10 request paralel).
 * - Harga & total dihitung ulang di server via `quoteMethod` (tidak pernah percaya klien).
 * - `expectedTotal` berbeda → 409 `PRICE_CHANGED`.
 * - Charge gateway dipanggil DI LUAR transaksi DB; bila gagal → order dibatalkan jujur (502).
 */
export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const token = deriveOrderToken(input.idempotencyKey);

  // 1. Cek idempotensi awal sebelum beban lain.
  const existing = await db.order.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: { invoice: true, total: true, expiresAt: true },
  });
  if (existing) {
    return {
      ok: true,
      idempotent: true,
      invoice: existing.invoice,
      token,
      total: existing.total.toString(),
      expiresAt: existing.expiresAt.toISOString(),
    };
  }

  // 2. Turnstile (aktif hanya bila TURNSTILE_SECRET diisi).
  const captcha = await verifyTurnstile(input.turnstileToken, input.ip);
  if (!captcha.ok) {
    return { ok: false, httpStatus: 400, code: captcha.code };
  }

  // 3. Muat produk, SKU, harga tier, & metode bayar.
  const game = await db.game.findFirst({
    where: { slug: input.gameSlug, status: "ACTIVE", category: { active: true } },
    include: { accountSchema: { select: { fields: true } } },
  });
  if (!game) return { ok: false, httpStatus: 400, code: "GAME_NOT_FOUND" };

  const rules: AccountFieldRule[] = game.accountSchema
    ? readFields(game.accountSchema.fields).map((f) => ({
        key: f.key,
        type: f.type,
        regex: f.regex,
        options: f.options
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean),
      }))
    : [];
  const accCheck = validateAccount(rules, input.account);
  if (!accCheck.ok) return { ok: false, httpStatus: 400, code: "INVALID_ACCOUNT" };

  const sku = await db.sku.findFirst({
    where: { code: input.skuCode, gameId: game.id, active: true },
    include: {
      prices: { where: { tier: "PUBLIC" } },
      suppliers: { where: { active: true }, orderBy: { priority: "asc" }, take: 1 },
    },
  });
  const unitPrice = sku?.prices[0]?.price;
  if (!sku || unitPrice === undefined) {
    return { ok: false, httpStatus: 400, code: "SKU_NOT_FOUND" };
  }

  const methodRow = await db.paymentMethod.findFirst({
    where: { code: input.methodCode, active: true },
  });
  if (!methodRow) return { ok: false, httpStatus: 400, code: "METHOD_NOT_FOUND" };

  const gateway = getPaymentGateway(methodRow.gateway);
  if (!gateway) return { ok: false, httpStatus: 502, code: "GATEWAY_UNAVAILABLE" };

  const payMethod: PayMethod = {
    code: methodRow.code,
    group: methodRow.group,
    name: { id: methodRow.nameId, en: methodRow.nameEn || methodRow.nameId },
    feeFlat: methodRow.feeFlat,
    feeBp: methodRow.feeBp,
    feePaidBy: methodRow.feePaidBy,
    minAmount: methodRow.minAmount,
    maxAmount: methodRow.maxAmount,
  };
  const quote = quoteMethod(payMethod, unitPrice);
  if (quote.blocked) {
    return { ok: false, httpStatus: 400, code: "AMOUNT_OUT_OF_RANGE" };
  }
  if (input.expectedTotal !== undefined && input.expectedTotal !== quote.total) {
    return {
      ok: false,
      httpStatus: 409,
      code: "PRICE_CHANGED",
      currentTotal: quote.total.toString(),
    };
  }

  // 4. Ambil nickname opsional dari cache/checker (kegagalan tidak menggagalkan produk tanpa cek).
  let nickname = "";
  if (game.supportsIdCheck) {
    const nickRes = await checkAccount(game.slug, accCheck.values);
    if (nickRes.status === "FOUND") nickname = nickRes.nickname;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + Math.max(1, methodRow.expiryMinutes) * 60_000);
  const invoice = generateInvoice(now);
  const tokenHash = hashOrderToken(token);
  const costPrice = sku.suppliers[0]?.costPrice ?? 0n;

  // 5. Simpan Order + OrderLine + Payment(PENDING) + OrderEvent + OutboxJob(expire-order).
  let created: { orderId: string; paymentId: string; invoice: string; expiresAt: Date };
  try {
    created = await db.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          invoice,
          publicTokenHash: tokenHash,
          userId: input.userId ?? null,
          phone: input.whatsapp,
          email: (input.email ?? "").trim(),
          locale: input.locale,
          status: "AWAITING_PAYMENT",
          tier: "PUBLIC",
          subtotal: unitPrice,
          fee: quote.fee,
          total: quote.total,
          idempotencyKey: input.idempotencyKey,
          ip: input.ip,
          expiresAt,
        },
      });
      await tx.orderLine.create({
        data: {
          orderId: order.id,
          skuId: sku.id,
          gameId: game.id,
          qty: 1,
          unitPrice,
          costPrice,
          accountData: accCheck.values as Prisma.InputJsonValue,
          nickname,
          skuNameId: sku.nameId,
          skuNameEn: sku.nameEn,
          gameNameId: game.nameId,
          gameNameEn: game.nameEn,
        },
      });
      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          methodId: methodRow.id,
          methodCode: methodRow.code,
          methodGroup: methodRow.group,
          gateway: methodRow.gateway,
          amount: quote.total,
          status: "PENDING",
          expiresAt,
        },
      });
      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          type: "ORDER_CREATED",
          fromStatus: null,
          toStatus: "AWAITING_PAYMENT",
          actor: input.userId ? `user:${input.userId}` : "buyer",
          data: {
            sku: sku.code,
            method: methodRow.code,
            total: quote.total.toString(),
          },
        },
      });
      await tx.outboxJob.create({
        data: {
          jobName: "expire-order",
          idempotencyKey: `expire:${order.id}`,
          payload: { orderId: order.id },
          runAt: expiresAt,
        },
      });
      return { orderId: order.id, paymentId: payment.id, invoice: order.invoice, expiresAt };
    });
  } catch (err) {
    // Perlombaan idempotensi paralel (10 request serentak): kembalikan order yang menang.
    if (isUniqueViolation(err)) {
      const winner = await db.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: { invoice: true, total: true, expiresAt: true },
      });
      if (winner) {
        return {
          ok: true,
          idempotent: true,
          invoice: winner.invoice,
          token,
          total: winner.total.toString(),
          expiresAt: winner.expiresAt.toISOString(),
        };
      }
    }
    throw err;
  }

  // 6. Panggil payment gateway DI LUAR transaksi DB (10 §1.3).
  try {
    const charge = await gateway.createCharge({
      orderId: created.orderId,
      invoice: created.invoice,
      amount: quote.total,
      methodCode: methodRow.code,
      methodGroup: methodRow.group,
      expiresAt: created.expiresAt,
      customer: {
        phone: input.whatsapp,
        email: input.email?.trim() || undefined,
        name: nickname || undefined,
      },
    });
    await db.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: created.paymentId },
        data: {
          gatewayRef: charge.gatewayRef,
          qrString: charge.qrString ?? "",
          vaNumber: charge.vaNumber ?? "",
          payCode: charge.payCode ?? "",
          deeplink: charge.deeplink ?? "",
          ...(charge.payload !== undefined && { payload: charge.payload as Prisma.InputJsonValue }),
        },
      });
      await tx.orderEvent.create({
        data: {
          orderId: created.orderId,
          type: "PAYMENT_CHARGED",
          fromStatus: "AWAITING_PAYMENT",
          toStatus: "AWAITING_PAYMENT",
          actor: `gateway:${gateway.code}`,
          data: { gatewayRef: charge.gatewayRef },
        },
      });
    });
  } catch {
    await db.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: created.paymentId },
        data: { status: "FAILED" },
      });
      await transitionOrder(tx, created.orderId, "CANCELLED", `gateway:${gateway.code}`, {
        type: "CHARGE_FAILED",
      });
    });
    return { ok: false, httpStatus: 502, code: "GATEWAY_ERROR" };
  }

  return {
    ok: true,
    idempotent: false,
    invoice: created.invoice,
    token,
    total: quote.total.toString(),
    expiresAt: created.expiresAt.toISOString(),
  };
}
