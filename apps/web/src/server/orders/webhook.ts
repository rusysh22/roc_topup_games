import "server-only";

import { createHash } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { formatMoney } from "@/lib/format";

import { ensureAdminAlert } from "../alerts";
import { db, type Tx } from "../db";
import { isNewAccountLargeOrder } from "../fraud/check";
import {
  enqueueOrderNotificationTx,
  enqueueWalletNotificationTx,
} from "../notifications/order-events";
import { getPaymentGateway } from "../payments/registry";
import type { VerifiedWebhookEvent } from "../payments/types";
import { releaseOrderPoints } from "../points/ledger";
import { markPromoUsedTx, releasePromoAndFlashSaleTx } from "../promo/promo";
import { applyResellerWebhookTx } from "../reseller/service";
import { getStoreSettings } from "../settings";
import { postWalletEntry } from "../wallet/ledger";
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

/** `paidAmount: null` = gateway menyatakan lunas tanpa menyebut nominal (hanya dari `getStatus`). */
export type PaymentEvent = Omit<VerifiedWebhookEvent, "paidAmount"> & { paidAmount: bigint | null };

async function lockPaymentOrder(tx: Tx, orderId: string): Promise<OrderStatus> {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  const rows = await tx.$queryRaw<{ status: OrderStatus }[]>(
    Prisma.sql`SELECT status FROM ${Prisma.raw(`"${schema}"."Order"`)} WHERE id = ${orderId} FOR UPDATE`,
  );
  return rows[0]!.status;
}

/**
 * Dana masuk saat pesanan sudah kedaluwarsa/dibatalkan, atau pembayaran kedua untuk pesanan yang
 * sama (D-075). Status akhir pesanan tidak dihidupkan lagi (harga & kuota sudah dilepas), tetapi
 * uangnya tidak boleh hilang: dicatat, lalu dikembalikan ke Saldo Maple atau diteruskan ke admin.
 */
async function recordLatePayment(
  tx: Tx,
  input: {
    paymentId: string;
    order: { id: string; invoice: string; userId: string | null };
    status: OrderStatus;
    event: PaymentEvent;
    actor: string;
  },
): Promise<{ result: string }> {
  const { order, event, status } = input;
  await tx.payment.update({
    where: { id: input.paymentId },
    data: { status: "PAID", paidAt: event.paidAt, paidAmount: event.paidAmount },
  });
  const settings = await getStoreSettings(tx);
  const amount = event.paidAmount ?? 0n;
  const credit = Boolean(order.userId) && settings.autoRefundFailed && amount > 0n;
  if (credit) {
    const posted = await postWalletEntry(tx, {
      userId: order.userId!,
      type: "REFUND",
      amount,
      refType: "LATE_PAYMENT",
      refId: input.paymentId,
      note: order.invoice,
    });
    if (!posted.duplicate) {
      await enqueueWalletNotificationTx(tx, {
        userId: order.userId!,
        jobKey: `wallet:late-payment:${input.paymentId}`,
        status: "REFUND",
        amount,
        balanceAfter: posted.balanceAfter,
      });
    }
  }
  await tx.orderEvent.create({
    data: {
      orderId: order.id,
      type: credit ? "LATE_PAYMENT_CREDITED" : "LATE_PAYMENT",
      fromStatus: status,
      toStatus: status,
      actor: input.actor,
      data: { gatewayRef: event.gatewayRef, paid: event.paidAmount?.toString() ?? "" },
    },
  });
  await ensureAdminAlert(tx, {
    type: "LATE_PAYMENT",
    severity: credit ? "WARNING" : "CRITICAL",
    entity: "Order",
    entityId: order.id,
    title: `Pembayaran masuk terlambat: ${order.invoice}`,
    message: credit
      ? `${formatMoney(amount, "id")} sudah dimasukkan ke Saldo Maple pembeli.`
      : `${formatMoney(amount, "id")} diterima setelah pesanan ditutup. Kembalikan dana ke pembeli.`,
  });
  return { result: credit ? "LATE_PAYMENT_CREDITED" : "LATE_PAYMENT" };
}

/**
 * Terapkan event pembayaran terverifikasi secara idempoten ke Payment + Order.
 * Dipakai oleh endpoint webhook DAN job rekonsiliasi `getStatus`.
 */
export async function applyVerifiedPaymentEvent(
  source: string,
  event: PaymentEvent,
  actor: string,
): Promise<{ result: string }> {
  return db.$transaction(async (tx) => {
    const found = await tx.payment.findUnique({
      where: { gatewayRef: event.gatewayRef },
      include: {
        order: {
          select: { id: true, invoice: true, total: true, userId: true, phone: true },
        },
      },
    });
    if (!found) {
      const topup = await applyWalletTopupWebhookTx(tx, event);
      if (topup) return topup;
      const reseller = await applyResellerWebhookTx(tx, event);
      if (reseller) return reseller;
      if (event.status === "PAID") {
        // Dana masuk tanpa tagihan yang dikenal (mis. balasan pembuatan tagihan terputus).
        await ensureAdminAlert(tx, {
          type: "PAYMENT_UNMATCHED",
          severity: "CRITICAL",
          entity: "Payment",
          entityId: event.gatewayRef,
          title: "Pembayaran tanpa pesanan",
          message: `Ref ${event.gatewayRef}: ${formatMoney(event.paidAmount ?? 0n, "id")} tidak cocok dengan pesanan mana pun.`,
        });
      }
      return { result: "PAYMENT_NOT_FOUND" };
    }

    // Kunci pesanan dulu, baru baca status: webhook, rekonsiliasi, dan kedaluwarsa bisa bersamaan.
    const order = found.order;
    const status = await lockPaymentOrder(tx, order.id);
    const payment = await tx.payment.findUniqueOrThrow({
      where: { id: found.id },
      select: { id: true, status: true },
    });
    if (payment.status === "PAID") return { result: `IGNORED_STATUS_${status}` };
    if (status !== "AWAITING_PAYMENT") {
      if (event.status !== "PAID") return { result: `IGNORED_STATUS_${status}` };
      return recordLatePayment(tx, { paymentId: payment.id, order, status, event, actor });
    }

    if (event.status === "PAID") {
      if (event.paidAmount !== order.total) {
        // 10 §1.3: nominal dibayar berbeda dari total order → ON_HOLD untuk investigasi.
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "PAID", paidAt: event.paidAt, paidAmount: event.paidAmount },
        });
        await transitionOrder(tx, order.id, "ON_HOLD", actor, {
          type: "PAYMENT_MISMATCH",
          paidAt: event.paidAt,
          data: {
            expected: order.total.toString(),
            paid: event.paidAmount?.toString() ?? "",
            gatewayRef: event.gatewayRef,
          },
        });
        await ensureAdminAlert(tx, {
          type: "PAYMENT_MISMATCH",
          severity: "CRITICAL",
          entity: "Order",
          entityId: order.id,
          title: `Jumlah bayar tidak cocok: ${order.invoice}`,
          message: `Tagihan ${formatMoney(order.total, "id")}, diterima ${event.paidAmount === null ? "belum diketahui" : formatMoney(event.paidAmount, "id")}.`,
        });
        return { result: "ON_HOLD_AMOUNT_MISMATCH" };
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "PAID", paidAt: event.paidAt, paidAmount: event.paidAmount },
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
    if (!isUniqueViolation(err)) throw err;
    // Kiriman ulang. Bila percobaan pertama gagal di tengah jalan (server mati, DB sibuk),
    // `processedAt` masih kosong: proses lagi, jangan dianggap selesai. Mutasinya idempoten.
    const seen = await db.webhookEvent.findUnique({
      where: { source_eventId: { source: gateway.code, eventId: verified.eventId } },
      select: { id: true, processedAt: true },
    });
    if (!seen || seen.processedAt) return { ok: true, duplicate: true };
    webhookRowId = seen.id;
  }

  const outcome = await applyVerifiedPaymentEvent(
    gateway.code,
    verified,
    `webhook:${gateway.code}`,
  );
  await db.webhookEvent.updateMany({
    where: { id: webhookRowId, processedAt: null },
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
