import "server-only";

import { createHash } from "node:crypto";

import type { Prisma } from "@/generated/prisma/client";

import { db } from "../db";
import { isNewAccountLargeOrder } from "../fraud/check";
import { enqueueOrderNotificationTx } from "../notifications/order-events";
import { getPaymentGateway } from "../payments/registry";
import type { VerifiedWebhookEvent } from "../payments/types";
import { releaseOrderPoints } from "../points/ledger";
import { markPromoUsedTx, releasePromoAndFlashSaleTx } from "../promo/promo";
import { applyResellerWebhookTx } from "../reseller/service";
import { getStoreSettings } from "../settings";
import { applyWalletTopupWebhookTx } from "../wallet/topup";

import { transitionOrder } from "./state-machine";

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002"
  );
}

export type WebhookProcessResult =
  | { ok: true; duplicate: boolean; status?: string }
  | { ok: false; httpStatus: 401 | 404; code: "UNKNOWN_GATEWAY" | "INVALID_SIGNATURE" };

/**
 * Terapkan event pembayaran terverifikasi secara idempoten ke Payment + Order.
 * Dipakai oleh endpoint webhook DAN job rekonsiliasi `getStatus`.
 */
export async function applyVerifiedPaymentEvent(
  source: string,
  event: VerifiedWebhookEvent,
  actor: string,
): Promise<{ result: string }> {
  return db.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { gatewayRef: event.gatewayRef },
      include: {
        order: { select: { id: true, status: true, total: true, userId: true, phone: true } },
      },
    });
    if (!payment) {
      const topup = await applyWalletTopupWebhookTx(tx, event);
      if (topup) return topup;
      const reseller = await applyResellerWebhookTx(tx, event);
      if (reseller) return reseller;
      return { result: "PAYMENT_NOT_FOUND" };
    }

    const order = payment.order;
    if (order.status !== "AWAITING_PAYMENT") {
      return { result: `IGNORED_STATUS_${order.status}` };
    }

    if (event.status === "PAID") {
      if (event.paidAmount !== order.total) {
        // 10 §1.3: nominal dibayar berbeda dari total order → ON_HOLD untuk investigasi.
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "PAID", paidAt: event.paidAt },
        });
        await transitionOrder(tx, order.id, "ON_HOLD", actor, {
          type: "PAYMENT_MISMATCH",
          data: {
            expected: order.total.toString(),
            paid: event.paidAmount.toString(),
            gatewayRef: event.gatewayRef,
          },
        });
        return { result: "ON_HOLD_AMOUNT_MISMATCH" };
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "PAID", paidAt: event.paidAt },
      });
      await markPromoUsedTx(tx, order.id);

      const settings = await getStoreSettings(tx);
      const holdFraud = await isNewAccountLargeOrder(tx, {
        orderId: order.id,
        userId: order.userId,
        phone: order.phone,
        total: order.total,
        threshold: settings.fraudNewAccountThreshold,
        now: event.paidAt,
      });

      if (holdFraud) {
        await transitionOrder(tx, order.id, "PAID", actor, {
          type: "PAYMENT_RECEIVED",
          paidAt: event.paidAt,
          data: {
            gatewayRef: event.gatewayRef,
            paidAmount: event.paidAmount.toString(),
            source,
          },
        });
        await transitionOrder(tx, order.id, "ON_HOLD", "system:fraud-guard", {
          type: "FRAUD_REVIEW_HOLD",
          data: {
            total: order.total.toString(),
            threshold: settings.fraudNewAccountThreshold.toString(),
          },
        });
        await tx.adminAlert.create({
          data: {
            type: "FRAUD_REVIEW",
            severity: "WARNING",
            entity: "Order",
            entityId: order.id,
            title: `Tahan verifikasi: ${order.id}`,
            message: `Order besar akun baru (${order.total.toString()}) melebihi ambang.`,
          },
        });
        await enqueueOrderNotificationTx(tx, {
          orderId: order.id,
          event: "PAYMENT_RECEIVED",
          jobKey: `order:${order.id}:paid`,
        });
        return { result: "ON_HOLD_FRAUD_REVIEW" };
      }

      await transitionOrder(tx, order.id, "PAID", actor, {
        type: "PAYMENT_RECEIVED",
        paidAt: event.paidAt,
        data: {
          gatewayRef: event.gatewayRef,
          paidAmount: event.paidAmount.toString(),
          source,
        },
        outbox: [
          {
            jobName: "fulfill",
            idempotencyKey: `fulfill:${order.id}`,
            payload: { orderId: order.id },
          },
        ],
      });
      await enqueueOrderNotificationTx(tx, {
        orderId: order.id,
        event: "PAYMENT_RECEIVED",
        jobKey: `order:${order.id}:paid`,
      });
      return { result: "PAID" };
    }

    if (event.status === "EXPIRED") {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "EXPIRED" },
      });
      await releaseOrderPoints(tx, order.id);
      await releasePromoAndFlashSaleTx(tx, order.id);
      await transitionOrder(tx, order.id, "EXPIRED", actor, {
        type: "ORDER_EXPIRED",
        data: { gatewayRef: event.gatewayRef, source },
      });
      return { result: "EXPIRED" };
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED" },
    });
    return { result: "PAYMENT_FAILED" };
  });
}

/**
 * Tangani webhook masuk dari gateway: verifikasi signature rawBody → catat `WebhookEvent`
 * (idempoten via unique `(source, eventId)`) → proses mutasi order.
 */
export async function processPaymentWebhook(
  gatewayCode: string,
  rawBody: Buffer,
  headers: Headers,
): Promise<WebhookProcessResult> {
  const gateway = getPaymentGateway(gatewayCode);
  if (!gateway) return { ok: false, httpStatus: 404, code: "UNKNOWN_GATEWAY" };

  const verified = await gateway.verifyWebhook(rawBody, headers);
  if (!verified) return { ok: false, httpStatus: 401, code: "INVALID_SIGNATURE" };

  const payloadHash = createHash("sha256").update(rawBody).digest("hex");
  let webhookRowId: string;
  try {
    const created = await db.webhookEvent.create({
      data: {
        source: gateway.code,
        eventId: verified.eventId,
        payloadHash,
      },
      select: { id: true },
    });
    webhookRowId = created.id;
  } catch (err) {
    if (isUniqueViolation(err)) {
      return { ok: true, duplicate: true };
    }
    throw err;
  }

  const outcome = await applyVerifiedPaymentEvent(
    gateway.code,
    verified,
    `webhook:${gateway.code}`,
  );
  await db.webhookEvent.update({
    where: { id: webhookRowId },
    data: {
      processedAt: new Date(),
      result: outcome.result,
      payloadHash,
    },
  });

  // Catat ringkasan webhook aman di Payment jika masih kosong.
  await db.payment.updateMany({
    where: { gatewayRef: verified.gatewayRef },
    data: { payload: verified.rawSummary as Prisma.InputJsonValue },
  });

  return { ok: true, duplicate: false, status: outcome.result };
}
