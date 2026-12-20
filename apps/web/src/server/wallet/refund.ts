import "server-only";

import { writeAudit, type Actor } from "../audit";
import { NotFoundError } from "../catalog/common";
import { db, type Tx } from "../db";
import {
  enqueueOrderNotificationTx,
  enqueueWalletNotificationTx,
} from "../notifications/order-events";
import { transitionOrder } from "../orders/state-machine";
import { releaseOrderPoints } from "../points/ledger";
import { releasePromoAndFlashSaleTx } from "../promo/promo";
import { assertCan } from "../policy";
import { getStoreSettings } from "../settings";

import { postWalletEntry } from "./ledger";

export class RefundThresholdError extends Error {
  readonly code = "REFUND_OVER_THRESHOLD";
}

export class RefundNotEligibleError extends Error {
  readonly code:
    "NO_USER_ACCOUNT" | "INVALID_ORDER_STATUS" | "REASON_REQUIRED" | "ALREADY_REFUNDED";
  constructor(
    code: "NO_USER_ACCOUNT" | "INVALID_ORDER_STATUS" | "REASON_REQUIRED" | "ALREADY_REFUNDED",
  ) {
    super(code);
    this.code = code;
  }
}

const REFUNDABLE_STATUSES = new Set(["FAILED", "ON_HOLD", "PAID", "MANUAL_QUEUE"]);

/**
 * Refund otomatis ke saldo dompet pengguna ketika order berstatus `FAILED` (Batch 06 → Batch 07).
 * Hanya untuk order yang terikat akun (`userId != null`) saat setting `wallet.autoRefundFailed` aktif.
 */
export async function maybeAutoRefundFailedOrder(
  tx: Tx,
  orderId: string,
  actor = "system:auto-refund",
  now = new Date(),
): Promise<boolean> {
  const settings = await getStoreSettings(tx);
  if (!settings.autoRefundFailed) return false;

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: { id: true, invoice: true, status: true, userId: true, total: true, pointsUsed: true },
  });
  if (!order || order.status !== "FAILED" || !order.userId || order.total <= 0n) {
    return false;
  }

  const posted = await postWalletEntry(tx, {
    userId: order.userId,
    type: "REFUND",
    amount: order.total,
    refType: "ORDER",
    refId: order.id,
    note: `Auto-refund ${order.invoice}`,
  });
  await releaseOrderPoints(tx, order.id, now);
  await releasePromoAndFlashSaleTx(tx, order.id);

  await transitionOrder(tx, order.id, "REFUNDED", actor, {
    type: "AUTO_REFUND_BALANCE",
    data: {
      amount: order.total.toString(),
      entryId: posted.entryId,
      duplicate: posted.duplicate,
    },
  });

  await tx.adminAlert.updateMany({
    where: { entity: "Order", entityId: order.id, resolvedAt: null },
    data: { resolvedAt: now },
  });

  if (!posted.duplicate) {
    await enqueueWalletNotificationTx(tx, {
      userId: order.userId,
      jobKey: `wallet:auto-refund:${order.id}`,
      status: "REFUND",
      amount: order.total,
      balanceAfter: posted.balanceAfter,
    });
  }

  return true;
}

/**
 * Refund manual ke Saldo Rusydani dari CMS Pesanan (`orders.refundBalance`).
 * Peran CS dibatasi ambang `wallet.csRefundThreshold`; idempoten per order (`WalletEntry` unik).
 */
export async function refundOrderToBalance(
  actor: Actor,
  orderId: string,
  reasonInput: string,
  now = new Date(),
): Promise<{ entryId: string; balanceAfter: bigint }> {
  assertCan(actor.role, "orders.refundBalance");
  const reason = reasonInput.trim();
  if (!reason) throw new RefundNotEligibleError("REASON_REQUIRED");

  const settings = await getStoreSettings();

  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, invoice: true, status: true, userId: true, total: true },
    });
    if (!order) throw new NotFoundError();
    if (order.status === "REFUNDED") throw new RefundNotEligibleError("ALREADY_REFUNDED");
    if (!REFUNDABLE_STATUSES.has(order.status)) {
      throw new RefundNotEligibleError("INVALID_ORDER_STATUS");
    }
    if (!order.userId) {
      throw new RefundNotEligibleError("NO_USER_ACCOUNT");
    }
    if (actor.role === "CS" && order.total > settings.csRefundThreshold) {
      throw new RefundThresholdError(
        `Nominal ${order.total} melebihi batas CS (${settings.csRefundThreshold})`,
      );
    }

    const posted = await postWalletEntry(tx, {
      userId: order.userId,
      type: "REFUND",
      amount: order.total,
      refType: "ORDER",
      refId: order.id,
      note: `${order.invoice}: ${reason}`,
    });
    if (posted.duplicate) {
      throw new RefundNotEligibleError("ALREADY_REFUNDED");
    }

    await releaseOrderPoints(tx, order.id, now);
    await releasePromoAndFlashSaleTx(tx, order.id);

    await transitionOrder(tx, order.id, "REFUNDED", `cms:${actor.id}`, {
      type: "MANUAL_REFUND_BALANCE",
      data: { amount: order.total.toString(), reason, entryId: posted.entryId },
    });
    await tx.adminAlert.updateMany({
      where: { entity: "Order", entityId: order.id, resolvedAt: null },
      data: { resolvedAt: now },
    });

    await writeAudit(tx, actor, {
      action: "refund_balance",
      entity: "Order",
      entityId: order.id,
      before: { status: order.status },
      after: {
        status: "REFUNDED",
        amount: order.total.toString(),
        balanceAfter: posted.balanceAfter.toString(),
      },
      reason,
    });

    await enqueueWalletNotificationTx(tx, {
      userId: order.userId,
      jobKey: `wallet:refund:${order.id}`,
      status: "REFUND",
      amount: order.total,
      balanceAfter: posted.balanceAfter,
    });
    await enqueueOrderNotificationTx(tx, {
      orderId: order.id,
      event: "ORDER_FAILED",
      jobKey: `order:${order.id}:refunded`,
      extraVars: { status: "REFUNDED" },
    });

    return { entryId: posted.entryId, balanceAfter: posted.balanceAfter };
  });
}

/**
 * Refund manual ke rekening/e-wallet pembeli (`orders.refundManual` — Finance/Owner).
 * Tidak menyentuh Saldo Rusydani; mewajibkan alasan (dan bukti opsional).
 */
export async function refundOrderManual(
  actor: Actor,
  orderId: string,
  input: { reason: string; proofKey?: string },
  now = new Date(),
): Promise<void> {
  assertCan(actor.role, "orders.refundManual");
  const reason = input.reason.trim();
  if (!reason) throw new RefundNotEligibleError("REASON_REQUIRED");
  const proofKey = (input.proofKey ?? "").trim();

  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, total: true },
    });
    if (!order) throw new NotFoundError();
    if (order.status === "REFUNDED") throw new RefundNotEligibleError("ALREADY_REFUNDED");
    if (!REFUNDABLE_STATUSES.has(order.status)) {
      throw new RefundNotEligibleError("INVALID_ORDER_STATUS");
    }

    await releaseOrderPoints(tx, order.id, now);
    await releasePromoAndFlashSaleTx(tx, order.id);
    await transitionOrder(tx, order.id, "REFUNDED", `cms:${actor.id}`, {
      type: "MANUAL_REFUND_BANK",
      data: { amount: order.total.toString(), reason, ...(proofKey && { proofKey }) },
    });
    await tx.adminAlert.updateMany({
      where: { entity: "Order", entityId: order.id, resolvedAt: null },
      data: { resolvedAt: now },
    });

    await writeAudit(tx, actor, {
      action: "refund_manual",
      entity: "Order",
      entityId: order.id,
      before: { status: order.status },
      after: { status: "REFUNDED", ...(proofKey && { proofKey }) },
      reason,
    });

    await enqueueOrderNotificationTx(tx, {
      orderId: order.id,
      event: "ORDER_FAILED",
      jobKey: `order:${order.id}:refunded-manual`,
      extraVars: { status: "REFUNDED" },
    });
  });
}
