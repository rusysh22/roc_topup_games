import "server-only";

import { ensureAdminAlert } from "../alerts";
import { writeAudit, type Actor } from "../audit";
import { NotFoundError } from "../catalog/common";
import { db, type Tx } from "../db";
import {
  enqueueOrderNotificationTx,
  enqueueWalletNotificationTx,
} from "../notifications/order-events";
import { receivedAmount } from "../orders/paid";
import { transitionOrder } from "../orders/state-machine";
import { assertCan } from "../policy";
import { settleRefundTx } from "../refunds/settle";
import { getStoreSettings } from "../settings";

import { postWalletEntry } from "./ledger";

export class RefundThresholdError extends Error {
  readonly code = "REFUND_OVER_THRESHOLD";
}

export class RefundNotEligibleError extends Error {
  constructor(readonly code: RefundNotEligibleCode) {
    super(code);
  }
}

type RefundNotEligibleCode =
  | "NO_USER_ACCOUNT"
  | "INVALID_ORDER_STATUS"
  | "REASON_REQUIRED"
  | "ALREADY_REFUNDED"
  | "AMOUNT_UNKNOWN";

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
  if (!order || order.status !== "FAILED" || !order.userId) return false;

  // Yang dikembalikan adalah dana yang diterima, bukan total tagihan (D-075). Pesanan Rp 0
  // (lunas oleh poin/promo) tetap diselesaikan agar poin & kuota promonya kembali.
  const amount = order.total <= 0n ? 0n : await receivedAmount(tx, order.id);
  if (amount === null || (amount <= 0n && order.total > 0n)) {
    await ensureAdminAlert(tx, {
      type: "REFUND_AMOUNT_UNKNOWN",
      severity: "CRITICAL",
      entity: "Order",
      entityId: order.id,
      title: `Refund perlu dicek: ${order.invoice}`,
      message: "Nominal yang diterima belum pasti, jadi dana tidak dikembalikan otomatis.",
    });
    return false;
  }

  const posted =
    amount > 0n
      ? await postWalletEntry(tx, {
          userId: order.userId,
          type: "REFUND",
          amount,
          refType: "ORDER",
          refId: order.id,
          note: `Auto-refund ${order.invoice}`,
        })
      : null;
  await settleRefundTx(tx, order.id, { destination: "BALANCE", now });

  await transitionOrder(tx, order.id, "REFUNDED", actor, {
    type: "AUTO_REFUND_BALANCE",
    data: {
      amount: amount.toString(),
      ...(posted && { entryId: posted.entryId, duplicate: posted.duplicate }),
    },
  });

  if (posted && !posted.duplicate) {
    await enqueueWalletNotificationTx(tx, {
      userId: order.userId,
      jobKey: `wallet:auto-refund:${order.id}`,
      status: "REFUND",
      amount,
      balanceAfter: posted.balanceAfter,
    });
  }

  return true;
}

/**
 * Refund manual ke Saldo Maple dari CMS Pesanan (`orders.refundBalance`).
 * Peran CS dibatasi ambang `wallet.csRefundThreshold`; idempoten per order (`WalletEntry` unik).
 */
export async function refundOrderToBalance(
  actor: Actor,
  orderId: string,
  reasonInput: string,
  now = new Date(),
): Promise<{ entryId: string | null; balanceAfter: bigint }> {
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
    const amount = order.total <= 0n ? 0n : await receivedAmount(tx, order.id);
    if (amount === null || (amount <= 0n && order.total > 0n)) {
      throw new RefundNotEligibleError("AMOUNT_UNKNOWN");
    }
    if (actor.role === "CS" && amount > settings.csRefundThreshold) {
      throw new RefundThresholdError(
        `Nominal ${amount} melebihi batas CS (${settings.csRefundThreshold})`,
      );
    }

    const posted =
      amount > 0n
        ? await postWalletEntry(tx, {
            userId: order.userId,
            type: "REFUND",
            amount,
            refType: "ORDER",
            refId: order.id,
            note: `${order.invoice}: ${reason}`,
          })
        : null;
    if (posted?.duplicate) {
      throw new RefundNotEligibleError("ALREADY_REFUNDED");
    }

    await settleRefundTx(tx, order.id, { destination: "BALANCE", now, cmsUserId: actor.id });

    await transitionOrder(tx, order.id, "REFUNDED", `cms:${actor.id}`, {
      type: "MANUAL_REFUND_BALANCE",
      data: { amount: amount.toString(), reason, ...(posted && { entryId: posted.entryId }) },
    });

    await writeAudit(tx, actor, {
      action: "refund_balance",
      entity: "Order",
      entityId: order.id,
      before: { status: order.status },
      after: {
        status: "REFUNDED",
        amount: amount.toString(),
        ...(posted && { balanceAfter: posted.balanceAfter.toString() }),
      },
      reason,
    });

    if (posted) {
      await enqueueWalletNotificationTx(tx, {
        userId: order.userId,
        jobKey: `wallet:refund:${order.id}`,
        status: "REFUND",
        amount,
        balanceAfter: posted.balanceAfter,
      });
    }
    await enqueueOrderNotificationTx(tx, {
      orderId: order.id,
      event: "ORDER_FAILED",
      jobKey: `order:${order.id}:refunded`,
      extraVars: { status: "REFUNDED" },
    });

    if (posted) return { entryId: posted.entryId, balanceAfter: posted.balanceAfter };
    const acct = await tx.walletAccount.findUnique({
      where: { userId: order.userId },
      select: { balance: true },
    });
    return { entryId: null, balanceAfter: acct?.balance ?? 0n };
  });
}

/**
 * Refund manual ke rekening/e-wallet pembeli (`orders.refundManual` — Finance/Owner).
 * Tidak menyentuh Saldo Maple; mewajibkan alasan (dan bukti opsional).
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

    // Nominal yang belum pasti boleh diselesaikan Finance setelah mengecek dashboard gateway.
    const amount = order.total <= 0n ? 0n : await receivedAmount(tx, order.id);
    await settleRefundTx(tx, order.id, {
      destination: "TRANSFER",
      now,
      cmsUserId: actor.id,
      ...(proofKey && { proofKey }),
    });
    await transitionOrder(tx, order.id, "REFUNDED", `cms:${actor.id}`, {
      type: "MANUAL_REFUND_BANK",
      data: {
        ...(amount !== null && { amount: amount.toString() }),
        reason,
        ...(proofKey && { proofKey }),
      },
    });

    await writeAudit(tx, actor, {
      action: "refund_manual",
      entity: "Order",
      entityId: order.id,
      before: { status: order.status },
      after: {
        status: "REFUNDED",
        ...(amount !== null && { amount: amount.toString() }),
        ...(proofKey && { proofKey }),
      },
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
