import "server-only";

import type { Tx } from "../db";
import { releaseOrderPoints, revokeEarnedPoints } from "../points/ledger";
import { releasePromoAndFlashSaleTx } from "../promo/promo";

/** Pengajuan sudah disetujui untuk ditransfer: pesanan tidak boleh dikirim lagi. */
export class RefundApprovedError extends Error {
  readonly code = "REFUND_APPROVED";
}

/** Cegah kirim ulang pesanan yang dananya sudah disetujui untuk dikembalikan. */
export async function assertNoApprovedRefund(
  client: Pick<Tx, "refundRequest">,
  orderId: string,
): Promise<void> {
  const row = await client.refundRequest.findFirst({
    where: { orderId, status: "APPROVED" },
    select: { id: true },
  });
  if (row) throw new RefundApprovedError();
}

/** Tugas antrean manual yang belum selesai ditutup agar tidak dikerjakan lagi. */
export async function closeOpenManualTasks(tx: Tx, orderId: string, now: Date): Promise<void> {
  await tx.manualTask.updateMany({
    where: { orderLine: { orderId }, status: { notIn: ["DONE", "FAILED"] } },
    data: { status: "FAILED", completedAt: now },
  });
}

/**
 * Dampak bersama semua jalur refund (otomatis, langsung dari CMS, pengajuan pembeli): poin
 * dipakai dikembalikan, poin hadiah ditarik, kuota promo dilepas, antrean manual ditutup,
 * peringatan diselesaikan, dan pengajuan yang masih terbuka ikut ditutup.
 */
export async function settleRefundTx(
  tx: Tx,
  orderId: string,
  opts: {
    destination: "BALANCE" | "TRANSFER";
    now: Date;
    cmsUserId?: string;
    proofKey?: string;
  },
): Promise<void> {
  const { now } = opts;
  await releaseOrderPoints(tx, orderId, now);
  await revokeEarnedPoints(tx, orderId, now);
  await releasePromoAndFlashSaleTx(tx, orderId);
  await closeOpenManualTasks(tx, orderId, now);
  await tx.adminAlert.updateMany({
    where: { entity: "Order", entityId: orderId, resolvedAt: null },
    data: { resolvedAt: now },
  });

  const request = await tx.refundRequest.findUnique({
    where: { orderId },
    select: { id: true, reviewedAt: true },
  });
  if (!request) return;
  await tx.refundRequest.update({
    where: { id: request.id },
    data: {
      status: "REFUNDED",
      destination: opts.destination,
      refundedAt: now,
      ...(opts.proofKey && { proofKey: opts.proofKey }),
      ...(opts.cmsUserId && { paidById: opts.cmsUserId }),
      ...(!request.reviewedAt && {
        reviewedAt: now,
        ...(opts.cmsUserId && { reviewedById: opts.cmsUserId }),
      }),
    },
  });
  await resolveRefundAlerts(tx, request.id, now);
}

export async function resolveRefundAlerts(tx: Tx, requestId: string, now: Date): Promise<void> {
  await tx.adminAlert.updateMany({
    where: { entity: "RefundRequest", entityId: requestId, resolvedAt: null },
    data: { resolvedAt: now },
  });
}
