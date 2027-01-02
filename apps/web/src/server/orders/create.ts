import "server-only";

import { randomBytes } from "node:crypto";

import type { Locale } from "@/i18n/config";
import type { Prisma } from "@/generated/prisma/client";
import type { PriceTier } from "@/generated/prisma/enums";
import { validateAccount, type AccountFieldRule } from "@/lib/checkout/account";
import {
  maxRedeemablePoints,
  pointDiscountAmount,
  quoteMethod,
  type PayMethod,
} from "@/lib/checkout/totals";

import { readFields } from "../catalog/account-schemas";
import { db } from "../db";
import { findBlacklistHit, isNewAccountLargeOrder } from "../fraud/check";
import { checkTransactionPin } from "../account/pin";
import { verifyTurnstile } from "../fraud/turnstile";
import { checkAccount } from "../fulfillment/account-check";
import {
  enqueueOrderNotificationTx,
  enqueueWalletNotificationTx,
} from "../notifications/order-events";
import { getPaymentGateway } from "../payments/registry";
import {
  getAvailablePoints,
  InsufficientPointsError,
  postPointEntry,
  releaseOrderPoints,
} from "../points/ledger";
import { getActiveFlashSalesByGame, reserveFlashSaleTx } from "../promo/flash-sale";
import {
  markPromoUsedTx,
  releasePromoAndFlashSaleTx,
  reservePromoTx,
  validateAndQuotePromo,
  type PromoErrorCode,
} from "../promo/promo";
import { getStoreSettings } from "../settings";
import { InsufficientBalanceError, postWalletEntry } from "../wallet/ledger";

import { transitionOrder } from "./state-machine";
import { deriveOrderToken, hashOrderToken } from "./tokens";
import { assertWeeklyLimitTx, WeeklyLimitError } from "./weekly-limit";

class FlashSaleSoldOutError extends Error {}
class PromoReserveError extends Error {
  constructor(readonly promoCode: PromoErrorCode) {
    super(promoCode);
  }
}

export type CreateOrderInput = {
  gameSlug: string;
  skuCode: string;
  methodCode: string;
  account: Record<string, unknown>;
  whatsapp: string;
  email?: string;
  locale: Locale;
  idempotencyKey: string;
  ip: string;
  userId?: string;
  pointsUsed?: number;
  promoCode?: string;
  expectedTotal?: bigint;
  turnstileToken?: string;
  /** PIN transaksi — wajib bila membayar dengan saldo (D-039). */
  pin?: string;
  /** Diisi bila pengguna belum punya PIN: PIN baru disimpan sebelum membayar. */
  pinConfirm?: string;
  /** "API" untuk order API reseller (kunci API menggantikan captcha & PIN). */
  channel?: "WEB" | "API";
  externalRef?: string;
};

export type CreateOrderResult =
  | {
      ok: true;
      idempotent: boolean;
      paidImmediately?: boolean;
      invoice: string;
      token: string;
      total: string;
      expiresAt: string;
    }
  | {
      ok: false;
      httpStatus: 400 | 403 | 409 | 502;
      code:
        | "CAPTCHA_REQUIRED"
        | "CAPTCHA_FAILED"
        | "GAME_NOT_FOUND"
        | "SKU_NOT_FOUND"
        | "INVALID_ACCOUNT"
        | "BLOCKED"
        | "LOGIN_REQUIRED"
        | "WEEKLY_LIMIT"
        | "METHOD_NOT_FOUND"
        | "BALANCE_REQUIRES_VERIFIED"
        | "PIN_REQUIRED"
        | "PIN_WRONG"
        | "PIN_LOCKED"
        | "PIN_INVALID"
        | "INSUFFICIENT_BALANCE"
        | "INSUFFICIENT_POINTS"
        | "POINTS_EXCEEDS_LIMIT"
        | `PROMO_${PromoErrorCode}`
        | "AMOUNT_OUT_OF_RANGE"
        | "PRICE_CHANGED"
        | "GATEWAY_UNAVAILABLE"
        | "GATEWAY_ERROR";
      currentTotal?: string;
      attemptsLeft?: number;
      lockedUntil?: string;
      pinError?: string;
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
 * Buat order baru (02 CHK-21, 10 §1.3, Batch 05/07):
 * - Idempotent berdasarkan `idempotencyKey` (aman untuk 10 request paralel).
 * - Harga sesuai `tier` pengguna di DB, dikurangi penukaran poin (maks 50% subtotal) & biaya metode.
 * - `BALANCE` memotong saldo dengan row lock `FOR UPDATE` dan langsung menandai order `PAID`.
 * - Gateway eksternal dipanggil DI LUAR transaksi DB; bila gagal poin yang direservasi dilepas kembali.
 */
export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const token = deriveOrderToken(input.idempotencyKey);

  // 1. Cek idempotensi awal sebelum beban lain.
  const existing = await db.order.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: { invoice: true, status: true, total: true, expiresAt: true },
  });
  if (existing) {
    return {
      ok: true,
      idempotent: true,
      paidImmediately: existing.status === "PAID",
      invoice: existing.invoice,
      token,
      total: existing.total.toString(),
      expiresAt: existing.expiresAt.toISOString(),
    };
  }

  // 2. Turnstile (aktif hanya bila TURNSTILE_SECRET diisi).
  const isApi = input.channel === "API";
  if (!isApi) {
    const captcha = await verifyTurnstile(input.turnstileToken, input.ip);
    if (!captcha.ok) {
      return { ok: false, httpStatus: 400, code: captcha.code };
    }
  }

  // 2b. Cek daftar hitam (PRD §7.8: nomor WA, email, IP, atau ID game).
  const rawAccMap = Object.fromEntries(
    Object.entries(input.account)
      .filter(([, v]) => typeof v === "string")
      .map(([k, v]) => [k, String(v)]),
  );
  const blHit = await findBlacklistHit(db, {
    phone: input.whatsapp,
    email: input.email,
    ip: input.ip,
    account: rawAccMap,
  });
  if (blHit) {
    return { ok: false, httpStatus: 403, code: "BLOCKED" };
  }

  // 3. Muat pengguna (jika login), produk, SKU, harga tier, & metode bayar.
  let tier: PriceTier = "COMMON";
  let userVerified = false;
  let internal = false;
  let availablePoints = 0;

  if (input.userId) {
    const userRow = await db.user.findUnique({
      where: { id: input.userId },
      select: { id: true, tier: true, emailVerified: true, internal: true },
    });
    if (userRow) {
      tier = userRow.tier;
      userVerified = userRow.emailVerified;
      internal = userRow.internal;
    }
  }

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
      prices: { where: { tier } },
      suppliers: { where: { active: true }, orderBy: { priority: "asc" }, take: 1 },
    },
  });
  const tierPrice = sku?.prices[0]?.price;
  if (!sku || tierPrice === undefined) {
    return { ok: false, httpStatus: 400, code: "SKU_NOT_FOUND" };
  }
  // Batas beli mingguan (D-056) dihitung per akun, jadi pembeli wajib masuk.
  if (sku.weeklyLimit > 0 && !input.userId) {
    return { ok: false, httpStatus: 403, code: "LOGIN_REQUIRED" };
  }

  const now = new Date();
  const fsMap = await getActiveFlashSalesByGame(game.id, now);
  const activeFs = fsMap.get(sku.id);
  const hasFlashSale = Boolean(activeFs && activeFs.price < tierPrice);
  const unitPrice = hasFlashSale ? activeFs!.price : tierPrice;

  const methodRow = await db.paymentMethod.findFirst({
    where: { code: input.methodCode, active: true },
  });
  if (!methodRow) return { ok: false, httpStatus: 400, code: "METHOD_NOT_FOUND" };

  const isWalletMethod = methodRow.group === "BALANCE";
  if (isWalletMethod && (!input.userId || !userVerified)) {
    return { ok: false, httpStatus: 403, code: "BALANCE_REQUIRES_VERIFIED" };
  }
  if (isWalletMethod && !isApi && input.userId) {
    const pinRes = await checkTransactionPin(input.userId, input.pin, input.pinConfirm);
    if (!pinRes.ok) {
      return {
        ok: false,
        httpStatus: pinRes.code === "PIN_INVALID" || pinRes.code === "PIN_REQUIRED" ? 400 : 403,
        code: pinRes.code,
        attemptsLeft: pinRes.attemptsLeft,
        lockedUntil: pinRes.lockedUntil,
        pinError: pinRes.pinError,
      };
    }
  }

  const gateway = isWalletMethod ? null : getPaymentGateway(methodRow.gateway);
  if (!isWalletMethod && !gateway) {
    return { ok: false, httpStatus: 502, code: "GATEWAY_UNAVAILABLE" };
  }

  const promoCodeInput = (input.promoCode ?? "").trim();
  let promoId: string | null = null;
  let promoDiscount = 0n;
  if (promoCodeInput) {
    const promoRes = await validateAndQuotePromo(db, {
      code: promoCodeInput,
      subtotal: unitPrice,
      categoryId: game.categoryId,
      gameId: game.id,
      skuId: sku.id,
      methodCode: methodRow.code,
      tier,
      userId: input.userId,
      phone: input.whatsapp,
      email: input.email,
      hasFlashSale,
      now,
    });
    if (!promoRes.ok) {
      return { ok: false, httpStatus: 400, code: `PROMO_${promoRes.code}` };
    }
    promoId = promoRes.promoId;
    promoDiscount = promoRes.discount;
  }

  const subtotalAfterPromo = unitPrice > promoDiscount ? unitPrice - promoDiscount : 0n;

  const settings = await getStoreSettings();
  const pointsUsed = Math.max(0, Math.trunc(input.pointsUsed ?? 0));
  let pointsDiscount = 0n;
  if (pointsUsed > 0) {
    if (!input.userId) return { ok: false, httpStatus: 400, code: "POINTS_EXCEEDS_LIMIT" };
    availablePoints = await getAvailablePoints(input.userId);
    const maxPts = maxRedeemablePoints(
      subtotalAfterPromo,
      availablePoints,
      settings.pointsRedeemMaxBp,
      settings.pointsValueIdr,
    );
    if (pointsUsed > maxPts) {
      return { ok: false, httpStatus: 400, code: "POINTS_EXCEEDS_LIMIT" };
    }
    pointsDiscount = pointDiscountAmount(pointsUsed, settings.pointsValueIdr);
  }

  const netSubtotal =
    subtotalAfterPromo > pointsDiscount ? subtotalAfterPromo - pointsDiscount : 0n;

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
  const quote = quoteMethod(payMethod, netSubtotal);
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

  // 4. Ambil nickname opsional dari cache/checker.
  let nickname = "";
  if (game.supportsIdCheck) {
    const nickRes = await checkAccount(game.slug, accCheck.values);
    if (nickRes.status === "FOUND") nickname = nickRes.nickname;
  }

  const expiresAt = new Date(now.getTime() + Math.max(1, methodRow.expiryMinutes) * 60_000);
  const invoice = generateInvoice(now);
  const tokenHash = hashOrderToken(token);
  const costPrice = sku.suppliers[0]?.costPrice ?? 0n;

  // 5. Simpan Order + OrderLine + Payment + reservasi FlashSale/Promo/Saldo/Poin atomik.
  let created: {
    orderId: string;
    paymentId: string;
    invoice: string;
    expiresAt: Date;
    heldForFraud: boolean;
  };
  try {
    created = await db.$transaction(async (tx) => {
      if (sku.weeklyLimit > 0 && input.userId) {
        await assertWeeklyLimitTx(tx, {
          skuId: sku.id,
          limit: sku.weeklyLimit,
          userId: input.userId,
          account: accCheck.values,
          idKey: rules[0]?.key,
          now,
        });
      }

      const reservedFs = hasFlashSale ? await reserveFlashSaleTx(tx, sku.id, 1, now) : null;
      if (hasFlashSale && !reservedFs) {
        throw new FlashSaleSoldOutError();
      }

      const order = await tx.order.create({
        data: {
          invoice,
          publicTokenHash: tokenHash,
          userId: input.userId ?? null,
          phone: input.whatsapp,
          email: (input.email ?? "").trim(),
          locale: input.locale,
          status: isWalletMethod ? "PAID" : "AWAITING_PAYMENT",
          tier,
          internal,
          subtotal: unitPrice,
          fee: quote.fee,
          promoDiscount,
          promoCodeId: promoId,
          flashSaleId: reservedFs?.id ?? null,
          pointsUsed,
          pointsDiscount,
          total: quote.total,
          idempotencyKey: input.idempotencyKey,
          channel: isApi ? "API" : "WEB",
          externalRef: input.externalRef ?? null,
          ip: input.ip,
          expiresAt,
          ...(isWalletMethod && { paidAt: now }),
        },
      });

      if (promoCodeInput) {
        const reservedPromo = await reservePromoTx(tx, {
          orderId: order.id,
          code: promoCodeInput,
          subtotal: unitPrice,
          categoryId: game.categoryId,
          gameId: game.id,
          skuId: sku.id,
          methodCode: methodRow.code,
          tier,
          userId: input.userId,
          phone: input.whatsapp,
          email: input.email,
          hasFlashSale,
          now,
        });
        if (!reservedPromo.ok) {
          throw new PromoReserveError(reservedPromo.code);
        }
        if (isWalletMethod) {
          await markPromoUsedTx(tx, order.id);
        }
      }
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

      if (pointsUsed > 0 && input.userId) {
        await postPointEntry(tx, {
          userId: input.userId,
          type: "REDEEM",
          points: -pointsUsed,
          refType: "ORDER",
          refId: order.id,
          note: invoice,
          now,
        });
      }

      if (isWalletMethod && input.userId) {
        if (quote.total > 0n) {
          await postWalletEntry(tx, {
            userId: input.userId,
            type: "PURCHASE",
            amount: -quote.total,
            refType: "ORDER",
            refId: order.id,
            note: invoice,
          });
        }
        const payment = await tx.payment.create({
          data: {
            orderId: order.id,
            methodId: methodRow.id,
            methodCode: methodRow.code,
            methodGroup: methodRow.group,
            gateway: "INTERNAL_WALLET",
            gatewayRef: `WAL-${invoice}`,
            amount: quote.total,
            status: "PAID",
            paidAmount: quote.total,
            paidAt: now,
            expiresAt,
          },
        });
        await tx.orderEvent.createMany({
          data: [
            {
              orderId: order.id,
              type: "ORDER_CREATED",
              fromStatus: null,
              toStatus: "AWAITING_PAYMENT",
              actor: `user:${input.userId}`,
              data: { sku: sku.code, method: methodRow.code, total: quote.total.toString() },
            },
            {
              orderId: order.id,
              type: "PAYMENT_RECEIVED",
              fromStatus: "AWAITING_PAYMENT",
              toStatus: "PAID",
              actor: "wallet:balance",
              data: { paidAmount: quote.total.toString() },
            },
          ],
        });

        const holdFraud = await isNewAccountLargeOrder(tx, {
          orderId: order.id,
          userId: input.userId,
          phone: input.whatsapp,
          total: quote.total,
          threshold: settings.fraudNewAccountThreshold,
          now,
        });
        if (holdFraud) {
          await transitionOrder(tx, order.id, "ON_HOLD", "system:fraud-guard", {
            type: "FRAUD_REVIEW_HOLD",
            data: {
              total: quote.total.toString(),
              threshold: settings.fraudNewAccountThreshold.toString(),
            },
          });
          await tx.adminAlert.create({
            data: {
              type: "FRAUD_REVIEW",
              severity: "WARNING",
              entity: "Order",
              entityId: order.id,
              title: `Tahan verifikasi: ${order.invoice}`,
              message: `Order besar akun baru (${quote.total.toString()}) melebihi ambang.`,
            },
          });
        } else {
          await tx.outboxJob.create({
            data: {
              jobName: "fulfill",
              idempotencyKey: `fulfill:${order.id}`,
              payload: { orderId: order.id },
            },
          });
        }
        return {
          orderId: order.id,
          paymentId: payment.id,
          invoice: order.invoice,
          expiresAt,
          heldForFraud: holdFraud,
        };
      }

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
      return {
        orderId: order.id,
        paymentId: payment.id,
        invoice: order.invoice,
        expiresAt,
        heldForFraud: false,
      };
    });
  } catch (err) {
    if (err instanceof FlashSaleSoldOutError) {
      return {
        ok: false,
        httpStatus: 409,
        code: "PRICE_CHANGED",
        currentTotal: tierPrice.toString(),
      };
    }
    if (err instanceof PromoReserveError) {
      return { ok: false, httpStatus: 400, code: `PROMO_${err.promoCode}` };
    }
    if (err instanceof InsufficientBalanceError) {
      return { ok: false, httpStatus: 409, code: "INSUFFICIENT_BALANCE" };
    }
    if (err instanceof InsufficientPointsError) {
      return { ok: false, httpStatus: 409, code: "INSUFFICIENT_POINTS" };
    }
    // Permintaan kembar bisa kalah di batas mingguan sebelum menyentuh kunci idempoten.
    if (isUniqueViolation(err) || err instanceof WeeklyLimitError) {
      const winner = await db.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: { invoice: true, status: true, total: true, expiresAt: true },
      });
      if (winner) {
        return {
          ok: true,
          idempotent: true,
          paidImmediately: winner.status === "PAID",
          invoice: winner.invoice,
          token,
          total: winner.total.toString(),
          expiresAt: winner.expiresAt.toISOString(),
        };
      }
    }
    if (err instanceof WeeklyLimitError) {
      return { ok: false, httpStatus: 409, code: "WEEKLY_LIMIT" };
    }
    throw err;
  }

  if (isWalletMethod || !gateway) {
    await db.$transaction(async (tx) => {
      await enqueueOrderNotificationTx(tx, {
        orderId: created.orderId,
        event: "PAYMENT_RECEIVED",
        jobKey: `order:${created.orderId}:paid`,
        token,
      });
      if (input.userId) {
        const acct = await tx.walletAccount.findUnique({
          where: { userId: input.userId },
          select: { balance: true },
        });
        if (acct) {
          await enqueueWalletNotificationTx(tx, {
            userId: input.userId,
            jobKey: `wallet:order:${created.orderId}:purchase`,
            status: "PURCHASE",
            amount: -quote.total,
            balanceAfter: acct.balance,
          });
        }
      }
    });
    return {
      ok: true,
      idempotent: false,
      paidImmediately: !created.heldForFraud,
      invoice: created.invoice,
      token,
      total: quote.total.toString(),
      expiresAt: created.expiresAt.toISOString(),
    };
  }

  // 6. Panggil payment gateway DI LUAR transaksi DB (10 §1.3).
  try {
    const charge = await gateway.createCharge({
      orderId: created.orderId,
      invoice: created.invoice,
      amount: quote.total,
      methodCode: methodRow.code,
      methodGroup: methodRow.group as Exclude<typeof methodRow.group, "BALANCE">,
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
      await enqueueOrderNotificationTx(tx, {
        orderId: created.orderId,
        event: "ORDER_CREATED",
        jobKey: `order:${created.orderId}:created`,
        token,
      });
    });
  } catch {
    await db.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: created.paymentId },
        data: { status: "FAILED" },
      });
      await releaseOrderPoints(tx, created.orderId, now);
      await releasePromoAndFlashSaleTx(tx, created.orderId);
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
