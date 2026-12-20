import "server-only";

import { db } from "../db";
import { getPaymentGateway } from "../payments/registry";
import { releaseOrderPoints } from "../points/ledger";
import { releasePromoAndFlashSaleTx } from "../promo/promo";

import { InvalidTransitionError, transitionOrder } from "./state-machine";
import { applyVerifiedPaymentEvent } from "./webhook";

/**
 * Job kedaluwarsa order (02 §7.3, 12 BATCH 05):
 * Order `AWAITING_PAYMENT` yang melewati `expiresAt` diubah menjadi `EXPIRED`.
 */
export async function expireDueOrders(now = new Date()): Promise<{ expired: number }> {
  const due = await db.order.findMany({
    where: { status: "AWAITING_PAYMENT", expiresAt: { lte: now } },
    select: { id: true },
    take: 100,
  });

  let expired = 0;
  for (const row of due) {
    try {
      await db.$transaction(async (tx) => {
        await tx.payment.updateMany({
          where: { orderId: row.id, status: "PENDING" },
          data: { status: "EXPIRED" },
        });
        await releaseOrderPoints(tx, row.id, now);
        await releasePromoAndFlashSaleTx(tx, row.id);
        await transitionOrder(tx, row.id, "EXPIRED", "job:expire-order", {
          type: "ORDER_EXPIRED",
          data: { expiredAt: now.toISOString() },
        });
        await tx.outboxJob.updateMany({
          where: { idempotencyKey: `expire:${row.id}`, status: "PENDING" },
          data: { status: "DISPATCHED", dispatchedAt: now },
        });
      });
      expired += 1;
    } catch (err) {
      if (err instanceof InvalidTransitionError) continue;
      throw err;
    }
  }
  return { expired };
}

/**
 * Rekonsiliasi status pembayaran (10 §1.3):
 * Tiap 5 menit, cek order `AWAITING_PAYMENT` yang berusia > 2 menit lewat `gateway.getStatus`.
 */
export async function reconcilePendingPayments(
  now = new Date(),
): Promise<{ checked: number; updated: number }> {
  const cutoff = new Date(now.getTime() - 2 * 60_000);
  const pending = await db.order.findMany({
    where: { status: "AWAITING_PAYMENT", createdAt: { lte: cutoff } },
    include: {
      payments: {
        where: { status: "PENDING", gatewayRef: { not: null } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    take: 50,
  });

  let checked = 0;
  let updated = 0;

  for (const order of pending) {
    const payment = order.payments[0];
    if (!payment || !payment.gatewayRef) continue;
    const gateway = getPaymentGateway(payment.gateway);
    if (!gateway) continue;
    checked += 1;

    const statusRes = await gateway.getStatus(payment.gatewayRef);
    if (statusRes.status === "PENDING") continue;

    const outcome = await applyVerifiedPaymentEvent(
      `reconcile:${gateway.code}`,
      {
        eventId: `reconcile:${payment.gatewayRef}:${statusRes.status}`,
        gatewayRef: payment.gatewayRef,
        status: statusRes.status,
        paidAmount: statusRes.paidAmount ?? order.total,
        paidAt: statusRes.paidAt ?? now,
        rawSummary: {
          reconciled: true,
          status: statusRes.status,
        },
      },
      "job:reconcile-payment",
    );
    if (!outcome.result.startsWith("IGNORED")) updated += 1;
  }

  return { checked, updated };
}
