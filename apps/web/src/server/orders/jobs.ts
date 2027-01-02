import "server-only";

import type { PaymentStatus } from "@/generated/prisma/enums";

import { ensureAdminAlert } from "../alerts";
import { db } from "../db";
import { fulfillOrder } from "../fulfillment/engine";
import { getPaymentGateway } from "../payments/registry";
import type { GatewayStatusResult } from "../payments/types";
import { releaseOrderPoints } from "../points/ledger";
import { releasePromoAndFlashSaleTx } from "../promo/promo";

import { InvalidTransitionError, transitionOrder } from "./state-machine";
import { applyVerifiedPaymentEvent } from "./webhook";

/** Gateway tidak bisa ditanya: tunda penutupan paling lama 30 menit setelah batas bayar. */
const EXPIRY_GRACE_MS = 30 * 60_000;
/** Satu panggilan job berhenti sebelum batas waktu worker; sisanya dikerjakan putaran berikutnya. */
const JOB_BUDGET_MS = 10_000;

type PendingCharge = { gateway: string; gatewayRef: string };

async function askGateway(charge: PendingCharge): Promise<GatewayStatusResult | "UNREACHABLE"> {
  const gateway = getPaymentGateway(charge.gateway);
  if (!gateway) return "UNREACHABLE";
  try {
    return await gateway.getStatus(charge.gatewayRef);
  } catch {
    return "UNREACHABLE";
  }
}

/** Teruskan jawaban `getStatus` ke jalur yang sama dengan webhook. */
async function applyGatewayStatus(
  charge: PendingCharge,
  res: GatewayStatusResult & { status: "PAID" | "EXPIRED" | "FAILED" },
  now: Date,
): Promise<string> {
  const outcome = await applyVerifiedPaymentEvent(
    `reconcile:${charge.gateway}`,
    {
      eventId: `reconcile:${charge.gatewayRef}:${res.status}`,
      gatewayRef: charge.gatewayRef,
      status: res.status,
      // Nominal yang tidak disebutkan gateway TIDAK dianggap lunas pas (D-075).
      paidAmount: res.paidAmount ?? null,
      paidAt: res.paidAt ?? now,
      rawSummary: { reconciled: true, status: res.status },
    },
    "job:reconcile-payment",
  );
  return outcome.result;
}

/**
 * Job kedaluwarsa order (02 §7.3, 12 BATCH 05):
 * Order `AWAITING_PAYMENT` yang melewati `expiresAt` diubah menjadi `EXPIRED`. Gateway ditanya
 * dulu: pembayaran yang webhook-nya tertunda tidak boleh membuat pesanan lunas ikut ditutup.
 */
export async function expireDueOrders(now = new Date()): Promise<{ expired: number }> {
  const started = Date.now();
  const due = await db.order.findMany({
    where: { status: "AWAITING_PAYMENT", expiresAt: { lte: now } },
    select: {
      id: true,
      expiresAt: true,
      payments: {
        where: { status: "PENDING", gatewayRef: { not: null } },
        select: { gateway: true, gatewayRef: true },
      },
    },
    orderBy: { expiresAt: "asc" },
    take: 100,
  });

  let expired = 0;
  for (const row of due) {
    if (Date.now() - started > JOB_BUDGET_MS) break;
    let postpone = false;
    for (const p of row.payments) {
      const charge = { gateway: p.gateway, gatewayRef: p.gatewayRef! };
      const res = await askGateway(charge);
      if (res === "UNREACHABLE") {
        postpone ||= now.getTime() - row.expiresAt.getTime() < EXPIRY_GRACE_MS;
      } else if (res.status === "PAID") {
        await applyGatewayStatus(charge, { ...res, status: "PAID" }, now);
        postpone = true;
      }
    }
    if (postpone) continue;

    try {
      await db.$transaction(async (tx) => {
        // Kunci pesanan lebih dulu (urutan yang sama dengan webhook) agar tidak saling tunggu.
        await transitionOrder(tx, row.id, "EXPIRED", "job:expire-order", {
          type: "ORDER_EXPIRED",
          data: { expiredAt: now.toISOString() },
        });
        await tx.payment.updateMany({
          where: { orderId: row.id, status: "PENDING" },
          data: { status: "EXPIRED" },
        });
        await releaseOrderPoints(tx, row.id, now);
        await releasePromoAndFlashSaleTx(tx, row.id);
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
 * Yang paling dekat batas bayar didahulukan agar antrean panjang tidak pernah terlewat.
 */
export async function reconcilePendingPayments(
  now = new Date(),
): Promise<{ checked: number; updated: number }> {
  const started = Date.now();
  const cutoff = new Date(now.getTime() - 2 * 60_000);
  const pending = await db.payment.findMany({
    where: {
      status: "PENDING",
      gatewayRef: { not: null },
      order: { status: "AWAITING_PAYMENT", createdAt: { lte: cutoff } },
    },
    select: { gateway: true, gatewayRef: true },
    orderBy: { expiresAt: "asc" },
    take: 200,
  });

  let checked = 0;
  let updated = 0;
  for (const p of pending) {
    if (Date.now() - started > JOB_BUDGET_MS) break;
    const charge = { gateway: p.gateway, gatewayRef: p.gatewayRef! };
    const res = await askGateway(charge);
    if (res === "UNREACHABLE") continue;
    checked += 1;
    if (res.status === "PENDING") continue;
    const result = await applyGatewayStatus(charge, { ...res, status: res.status }, now);
    if (!result.startsWith("IGNORED")) updated += 1;
  }

  const other = await reconcileAccountPayments(now, started);
  return { checked: checked + other.checked, updated: updated + other.updated };
}

/**
 * Isi saldo dan biaya reseller (D-075): dulu hanya mengandalkan webhook, jadi tagihan yang
 * webhook-nya hilang menggantung selamanya dan pengajuan reseller baru ikut terblokir.
 */
async function reconcileAccountPayments(now: Date, started: number) {
  const [topups, apps] = await Promise.all([
    db.walletTopup.findMany({
      where: { status: "PENDING" },
      select: { id: true, gateway: true, gatewayRef: true, expiresAt: true },
      orderBy: { expiresAt: "asc" },
      take: 100,
    }),
    db.resellerApplication.findMany({
      where: { status: "AWAITING_PAYMENT" },
      select: { id: true, gateway: true, gatewayRef: true, expiresAt: true },
      orderBy: { createdAt: "asc" },
      take: 100,
    }),
  ]);
  const rows = [
    ...topups.map((r) => ({ ...r, kind: "TOPUP" as const })),
    ...apps.map((r) => ({ ...r, kind: "RESELLER" as const })),
  ];
  let checked = 0;
  let updated = 0;
  for (const row of rows) {
    if (Date.now() - started > JOB_BUDGET_MS) break;
    const overdueMs = row.expiresAt ? now.getTime() - row.expiresAt.getTime() : 0;
    let canClose = overdueMs > 0;
    if (row.gatewayRef && row.gateway) {
      const charge = { gateway: row.gateway, gatewayRef: row.gatewayRef };
      const res = await askGateway(charge);
      if (res === "UNREACHABLE") {
        canClose = overdueMs > EXPIRY_GRACE_MS;
      } else {
        checked += 1;
        if (res.status !== "PENDING") {
          const result = await applyGatewayStatus(charge, { ...res, status: res.status }, now);
          if (!result.startsWith("IGNORED")) updated += 1;
          continue;
        }
      }
    }
    if (!canClose) continue;
    const closed: PaymentStatus = "EXPIRED";
    const res =
      row.kind === "TOPUP"
        ? await db.walletTopup.updateMany({
            where: { id: row.id, status: "PENDING" },
            data: { status: closed },
          })
        : await db.resellerApplication.updateMany({
            where: { id: row.id, status: "AWAITING_PAYMENT" },
            data: { status: "REJECTED", reviewNote: "Batas waktu pembayaran habis." },
          });
    updated += res.count;
  }
  return { checked, updated };
}

/** Pesanan lunas yang tidak bergerak lebih lama dari ini dianggap macet. */
const STUCK_PAID_MS = 10 * 60_000;
/** Lebih panjang dari seluruh jadwal cek status supplier (2 + 5 + 15 + 30 menit). */
const STUCK_PROCESSING_MS = 60 * 60_000;

/**
 * Jaring pengaman (D-075): server mati di antara langkah bisa meninggalkan pesanan yang SUDAH
 * DIBAYAR tanpa ada tugas yang melanjutkannya. Yang belum pernah dikirim dijalankan lagi (aman,
 * `fulfillOrder` idempoten); yang sudah terlanjur dikirim hanya dilaporkan agar tidak beli dobel.
 */
export async function recoverStuckOrders(
  now = new Date(),
): Promise<{ restarted: number; alerted: number }> {
  const paidCutoff = new Date(now.getTime() - STUCK_PAID_MS);
  const stuckPaid = await db.order.findMany({
    where: { status: "PAID", paidAt: { lte: paidCutoff }, updatedAt: { lte: paidCutoff } },
    select: { id: true },
    orderBy: { paidAt: "asc" },
    take: 20,
  });
  const overdueRetry = await db.fulfillment.findMany({
    where: {
      status: "RETRYING",
      nextRetryAt: { lte: paidCutoff },
      orderLine: { order: { status: "PROCESSING" } },
    },
    select: {
      attempt: true,
      orderLine: {
        select: {
          orderId: true,
          fulfillments: { orderBy: { attempt: "desc" }, take: 1, select: { attempt: true } },
        },
      },
    },
    take: 20,
  });
  const restart = new Set([
    ...stuckPaid.map((o) => o.id),
    ...overdueRetry
      // Hanya percobaan terakhir; percobaan lama yang sudah disusul tidak dihitung.
      .filter((f) => f.orderLine.fulfillments[0]?.attempt === f.attempt)
      .map((f) => f.orderLine.orderId),
  ]);
  let restarted = 0;
  for (const id of restart) {
    try {
      const out = await fulfillOrder(id, { actor: "job:recover-order", now });
      if (out.status !== "SKIPPED") restarted += 1;
    } catch (err) {
      // Satu pesanan bermasalah tidak menahan pesanan lain; putaran berikutnya mencoba lagi.
      console.error("recover-orders gagal untuk satu pesanan:", err);
    }
  }

  const silent = await db.order.findMany({
    where: {
      status: "PROCESSING",
      updatedAt: { lte: new Date(now.getTime() - STUCK_PROCESSING_MS) },
      id: { notIn: [...restart] },
    },
    select: { id: true, invoice: true },
    orderBy: { updatedAt: "asc" },
    take: 50,
  });
  // Yang sudah dilaporkan (jenis apa pun) dalam 24 jam tidak dilaporkan ulang.
  const known = new Set(
    (
      await db.adminAlert.findMany({
        where: {
          entity: "Order",
          entityId: { in: silent.map((o) => o.id) },
          createdAt: { gte: new Date(now.getTime() - 86_400_000) },
        },
        select: { entityId: true },
      })
    ).map((a) => a.entityId),
  );
  const fresh = silent.filter((o) => !known.has(o.id));
  for (const o of fresh) {
    await ensureAdminAlert(db, {
      type: "ORDER_STUCK",
      severity: "CRITICAL",
      entity: "Order",
      entityId: o.id,
      title: `Pesanan belum selesai: ${o.invoice}`,
      message: "Sudah dibayar, tetapi pengiriman belum selesai lebih dari 1 jam.",
    });
  }
  return { restarted, alerted: fresh.length };
}
