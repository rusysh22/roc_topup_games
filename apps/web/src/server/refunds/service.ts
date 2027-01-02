import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { RefundDestination, RefundReason, RefundStatus } from "@/generated/prisma/enums";
import { codeLabel } from "@/i18n/codes";
import { contentLocale } from "@/i18n/config";
import { countryCodeOf, normalizePhoneIntl } from "@/lib/checkout/account";
import { formatMoney } from "@/lib/format";
import {
  canRequestRefund,
  maskPayoutNumber,
  OPEN_REFUND_STATUSES,
  REFUND_NOTE_MAX,
  refundReasonsFor,
} from "@/lib/orders/refund";
import { decryptPii, encryptPii } from "@/lib/pii/crypto";

import { writeAudit, type Actor } from "../audit";
import { listResult, NotFoundError, paging, searchTerm, type ListQuery } from "../catalog/common";
import { wibMonthStart } from "../cms/dashboard";
import { db, type Tx } from "../db";
import {
  enqueueOrderNotificationTx,
  enqueueWalletNotificationTx,
} from "../notifications/order-events";
import { receivedAmount } from "../orders/paid";
import { transitionOrder } from "../orders/state-machine";
import { verifyOrderToken } from "../orders/tokens";
import { assertCan, can } from "../policy";
import { getStoreSettings } from "../settings";
import { putImage } from "../storage";
import { postWalletEntry } from "../wallet/ledger";
import { RefundThresholdError } from "../wallet/refund";

import { closeOpenManualTasks, resolveRefundAlerts, settleRefundTx } from "./settle";

export type RefundRequestErrorCode =
  | "ORDER_NOT_FOUND"
  | "NOT_ELIGIBLE"
  | "ALREADY_REQUESTED"
  | "INVALID_REASON"
  | "NOTE_REQUIRED"
  | "NOTE_TOO_LONG"
  | "PAYOUT_REQUIRED"
  | "PAYOUT_NUMBER"
  | "PHONE_MISMATCH"
  | "EMAIL_MISMATCH";

export class RefundRequestError extends Error {
  constructor(readonly code: RefundRequestErrorCode) {
    super(code);
  }
}

export type SubmitRefundInput = {
  invoice: string;
  token: string;
  reason: string;
  note: string;
  evidence?: File | null;
  payoutChannel?: string;
  payoutName?: string;
  payoutNumber?: string;
  /** Pembeli tanpa akun: nomor WhatsApp pesanan, bukti bahwa ia pembelinya. */
  phone?: string;
  /** Pengganti nomor WhatsApp bila pesanan hanya memakai email. */
  email?: string;
};

const clean = (v: string | undefined, max: number) => (v ?? "").trim().slice(0, max);

/**
 * Pembeli mengajukan refund dari halaman pesanan (D-068). Pemilik akun → Saldo Maple; pembeli
 * tanpa akun → bank/e-wallet dan wajib menyebut nomor WhatsApp pesanan.
 */
export async function submitRefundRequest(input: SubmitRefundInput, now = new Date()) {
  const order = await db.order.findUnique({
    where: { invoice: input.invoice },
    select: {
      id: true,
      invoice: true,
      publicTokenHash: true,
      userId: true,
      phone: true,
      email: true,
      status: true,
      paidAt: true,
      completedAt: true,
      total: true,
      refundRequest: { select: { id: true } },
    },
  });
  if (!order || !verifyOrderToken(input.token, order.publicTokenHash)) {
    throw new RefundRequestError("ORDER_NOT_FOUND");
  }
  if (order.refundRequest) throw new RefundRequestError("ALREADY_REQUESTED");
  if (!canRequestRefund(order, now)) throw new RefundRequestError("NOT_ELIGIBLE");

  const reason = input.reason as RefundReason;
  if (!refundReasonsFor(order.status).includes(reason)) {
    throw new RefundRequestError("INVALID_REASON");
  }
  const note = input.note.trim();
  if (note.length > REFUND_NOTE_MAX) throw new RefundRequestError("NOTE_TOO_LONG");
  if (reason === "OTHER" && !note) throw new RefundRequestError("NOTE_REQUIRED");

  const destination: RefundDestination = order.userId ? "BALANCE" : "TRANSFER";
  let payout = { payoutChannel: "", payoutName: "", payoutNumber: "" };
  if (destination === "TRANSFER") {
    // WhatsApp opsional untuk tamu: tanpa nomor, buktinya email pesanan (D-075).
    const proven = order.phone
      ? normalizePhoneIntl(countryCodeOf(order.phone), input.phone ?? "") === order.phone
      : order.email !== "" &&
        (input.email ?? "").trim().toLowerCase() === order.email.trim().toLowerCase();
    if (!proven) throw new RefundRequestError(order.phone ? "PHONE_MISMATCH" : "EMAIL_MISMATCH");
    const payoutChannel = clean(input.payoutChannel, 60);
    const payoutName = clean(input.payoutName, 100);
    const digits = (input.payoutNumber ?? "").replace(/[\s.-]/g, "");
    if (!payoutChannel || !payoutName || !digits) throw new RefundRequestError("PAYOUT_REQUIRED");
    if (!/^\d{6,24}$/.test(digits)) throw new RefundRequestError("PAYOUT_NUMBER");
    payout = { payoutChannel, payoutName, payoutNumber: encryptPii(digits) };
  }

  // Belum pasti = pesanan sudah diloloskan Finance/Owner setelah dicek manual → pakai tagihannya.
  const amount = (await receivedAmount(db, order.id)) ?? order.total;
  if (amount <= 0n) throw new RefundRequestError("NOT_ELIGIBLE");

  const file = input.evidence;
  const evidenceKey = file && file.size > 0 ? await putImage("refunds", file) : null;

  try {
    return await db.$transaction(async (tx) => {
      const row = await tx.refundRequest.create({
        data: {
          orderId: order.id,
          userId: order.userId,
          reason,
          note,
          evidenceKey,
          amount,
          destination,
          ...payout,
        },
        select: { id: true, status: true },
      });
      await tx.adminAlert.create({
        data: {
          type: "REFUND_REQUEST",
          severity: "WARNING",
          entity: "RefundRequest",
          entityId: row.id,
          title: `Permintaan refund ${order.invoice}`,
          message: `${codeLabel("refundReason", reason, "id")} · ${formatMoney(amount, "id")}`,
        },
      });
      await notifyRefundTx(tx, order.id, row.id, "REQUESTED", "", now);
      return row;
    });
  } catch (err) {
    if (typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002") {
      throw new RefundRequestError("ALREADY_REQUESTED");
    }
    throw err;
  }
}

async function notifyRefundTx(
  tx: Tx,
  orderId: string,
  requestId: string,
  status: RefundStatus,
  note: string,
  now: Date,
): Promise<void> {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { locale: true },
  });
  await enqueueOrderNotificationTx(tx, {
    orderId,
    event: "REFUND_UPDATE",
    // Waktu ikut di kunci: pengajuan yang dibuka lagi boleh memberi kabar kedua kalinya.
    jobKey: `refund:${requestId}:${status}:${now.getTime()}`,
    extraVars: {
      status: codeLabel("refundStatus", status, contentLocale(order.locale)),
      note,
    },
  });
}

// ---------------------------------------------------------------- CMS

const STATUSES: readonly RefundStatus[] = [
  "REQUESTED",
  "REVIEWING",
  "APPROVED",
  "REFUNDED",
  "REJECTED",
];
const REASON_CODES: readonly RefundReason[] = [
  "NOT_RECEIVED",
  "PARTIAL",
  "WRONG_ID",
  "TOO_LONG",
  "OTHER",
];

export async function listCmsRefunds(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "orders.view");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const where: Prisma.RefundRequestWhereInput = {
    ...(STATUSES.includes(f.status as RefundStatus) && { status: f.status as RefundStatus }),
    ...(f.status === "open" && { status: { in: [...OPEN_REFUND_STATUSES] } }),
    ...(REASON_CODES.includes(f.reason as RefundReason) && { reason: f.reason as RefundReason }),
    ...((f.destination === "BALANCE" || f.destination === "TRANSFER") && {
      destination: f.destination,
    }),
    ...(q && {
      OR: [
        { order: { invoice: { contains: q, mode: "insensitive" } } },
        { user: { name: { contains: q, mode: "insensitive" } } },
        { payoutName: { contains: q, mode: "insensitive" } },
        { note: { contains: q, mode: "insensitive" } },
      ],
    }),
  };
  const [rows, total] = await Promise.all([
    db.refundRequest.findMany({
      where,
      // Urutan enum = urutan kerja: Diajukan, Ditinjau, Disetujui, lalu yang sudah selesai.
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip,
      take,
      omit: { payoutNumber: true },
      include: {
        user: { select: { name: true } },
        order: {
          select: {
            id: true,
            invoice: true,
            status: true,
            lines: { take: 1, select: { gameNameId: true, skuNameId: true } },
          },
        },
      },
    }),
    db.refundRequest.count({ where }),
  ]);
  return listResult(rows, total, page);
}

/** Jumlah pengajuan yang menunggu toko (angka di menu CMS & dasbor). */
export function countOpenRefunds(): Promise<number> {
  return db.refundRequest.count({ where: { status: { in: [...OPEN_REFUND_STATUSES] } } });
}

/**
 * Ringkasan Owner: menunggu, dana kembali bulan ini (WIB) dari SEMUA jalur termasuk otomatis,
 * dan alasan terbanyak dari pengajuan bulan ini.
 */
export async function getRefundSummary(actor: Actor, now = new Date()) {
  assertCan(actor.role, "orders.view");
  const monthStart = wibMonthStart(now);
  const [open, events, reasons] = await Promise.all([
    db.refundRequest.aggregate({
      where: { status: { in: [...OPEN_REFUND_STATUSES] } },
      _count: { _all: true },
      _sum: { amount: true },
    }),
    db.orderEvent.findMany({
      where: {
        toStatus: "REFUNDED",
        createdAt: { gte: monthStart, lte: now },
        order: { internal: false },
      },
      select: { type: true, data: true, order: { select: { total: true } } },
    }),
    db.refundRequest.groupBy({
      by: ["reason"],
      where: { createdAt: { gte: monthStart, lte: now } },
      _count: { _all: true },
      orderBy: { _count: { reason: "desc" } },
      take: 3,
    }),
  ]);
  let balance = 0n;
  let transfer = 0n;
  for (const e of events) {
    const paid = (e.data as { amount?: unknown } | null)?.amount;
    const amount = typeof paid === "string" && /^\d+$/.test(paid) ? BigInt(paid) : e.order.total;
    if (e.type === "MANUAL_REFUND_BANK") transfer += amount;
    else balance += amount;
  }
  return {
    openCount: open._count._all,
    openAmount: open._sum.amount ?? 0n,
    monthCount: events.length,
    monthAmount: balance + transfer,
    balance,
    transfer,
    reasons: reasons.map((r) => ({ reason: r.reason, count: r._count._all })),
  };
}

export async function getCmsRefund(actor: Actor, id: string) {
  assertCan(actor.role, "orders.view");
  const row = await db.refundRequest.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      reviewedBy: { select: { name: true } },
      paidBy: { select: { name: true } },
      order: {
        select: {
          id: true,
          invoice: true,
          status: true,
          phone: true,
          paidAt: true,
          completedAt: true,
          createdAt: true,
          lines: {
            take: 1,
            select: {
              gameNameId: true,
              gameNameEn: true,
              skuNameId: true,
              skuNameEn: true,
              nickname: true,
              accountData: true,
              fulfillments: {
                orderBy: { attempt: "desc" },
                take: 1,
                select: {
                  status: true,
                  serial: true,
                  supplierRef: true,
                  lastError: true,
                  supplier: { select: { name: true } },
                },
              },
              manualTask: { select: { status: true, notes: true, proofKey: true } },
            },
          },
        },
      },
    },
  });
  if (!row) return null;
  const number = row.payoutNumber ? decryptPii(row.payoutNumber) : "";
  return {
    ...row,
    // Nomor lengkap hanya untuk peran yang mentransfer (Finance/Owner).
    payoutNumber: can(actor.role, "orders.refundManual") ? number : maskPayoutNumber(number),
  };
}

export class RefundReviewError extends Error {
  constructor(
    readonly code: "STALE" | "NOTE_REQUIRED" | "ORDER_BUSY" | "ALREADY_REFUNDED" | "PROOF_REQUIRED",
  ) {
    super(code);
  }
}

/** Kunci status dengan compare-and-set: dua admin tidak bisa memutuskan hal yang sama dua kali. */
async function moveRequest(
  tx: Tx,
  id: string,
  from: readonly RefundStatus[],
  data: Prisma.RefundRequestUncheckedUpdateManyInput,
) {
  const before = await tx.refundRequest.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!before) throw new NotFoundError();
  const moved = await tx.refundRequest.updateMany({
    where: { id, status: { in: [...from] } },
    data,
  });
  if (moved.count !== 1) throw new RefundReviewError("STALE");
  const row = await tx.refundRequest.findUniqueOrThrow({
    where: { id },
    omit: { payoutNumber: true },
    include: {
      order: { select: { id: true, invoice: true, status: true, userId: true, total: true } },
    },
  });
  return { before: before.status, row };
}

/** Diajukan → Ditinjau; juga membuka lagi pengajuan yang ditolak. */
export async function startRefundReview(actor: Actor, id: string, now = new Date()): Promise<void> {
  assertCan(actor.role, "orders.refundBalance");
  await db.$transaction(async (tx) => {
    const { before, row } = await moveRequest(tx, id, ["REQUESTED", "REJECTED"], {
      status: "REVIEWING",
      reviewNote: "",
      reviewedById: null,
      reviewedAt: null,
    });
    if (row.order.status === "REFUNDED") throw new RefundReviewError("ALREADY_REFUNDED");
    await writeAudit(tx, actor, {
      action: "refund_review",
      entity: "RefundRequest",
      entityId: id,
      before: { status: before },
      after: { status: "REVIEWING" },
    });
    await notifyRefundTx(tx, row.order.id, id, "REVIEWING", "", now);
  });
}

export async function rejectRefundRequest(
  actor: Actor,
  id: string,
  noteInput: string,
  now = new Date(),
): Promise<void> {
  assertCan(actor.role, "orders.refundBalance");
  const note = clean(noteInput, REFUND_NOTE_MAX);
  if (!note) throw new RefundReviewError("NOTE_REQUIRED");
  await db.$transaction(async (tx) => {
    const { before, row } = await moveRequest(tx, id, ["REQUESTED", "REVIEWING"], {
      status: "REJECTED",
      reviewNote: note,
      reviewedById: actor.id,
      reviewedAt: now,
    });
    await resolveRefundAlerts(tx, id, now);
    await writeAudit(tx, actor, {
      action: "refund_reject",
      entity: "RefundRequest",
      entityId: id,
      before: { status: before },
      after: { status: "REJECTED" },
      reason: note,
    });
    await notifyRefundTx(tx, row.order.id, id, "REJECTED", note, now);
  });
}

/**
 * Setujui. Tujuan saldo → dana langsung kembali dan pesanan menjadi REFUNDED. Tujuan
 * bank/e-wallet → menunggu Finance mengunggah bukti transfer (`payRefundRequest`).
 */
export async function approveRefundRequest(
  actor: Actor,
  id: string,
  noteInput = "",
  now = new Date(),
): Promise<{ status: "APPROVED" | "REFUNDED" }> {
  assertCan(actor.role, "orders.refundBalance");
  const note = clean(noteInput, REFUND_NOTE_MAX);
  const settings = await getStoreSettings();

  return db.$transaction(async (tx) => {
    const { before, row } = await moveRequest(tx, id, ["REQUESTED", "REVIEWING"], {
      status: "APPROVED",
      reviewNote: note,
      reviewedById: actor.id,
      reviewedAt: now,
    });
    const { order } = row;
    assertOrderRefundable(order.status);
    if (actor.role === "CS" && row.amount > settings.csRefundThreshold) {
      throw new RefundThresholdError();
    }

    if (row.destination === "BALANCE" && order.userId) {
      const posted = await postWalletEntry(tx, {
        userId: order.userId,
        type: "REFUND",
        amount: row.amount,
        refType: "ORDER",
        refId: order.id,
        note: order.invoice,
      });
      if (posted.duplicate) throw new RefundReviewError("ALREADY_REFUNDED");
      await settleRefundTx(tx, order.id, { destination: "BALANCE", now, cmsUserId: actor.id });
      await transitionOrder(tx, order.id, "REFUNDED", `cms:${actor.id}`, {
        type: "MANUAL_REFUND_BALANCE",
        data: { amount: row.amount.toString(), requestId: id, entryId: posted.entryId },
      });
      await writeAudit(tx, actor, {
        action: "refund_approve",
        entity: "RefundRequest",
        entityId: id,
        before: { status: before, orderStatus: order.status },
        after: { status: "REFUNDED", amount: row.amount.toString(), destination: "BALANCE" },
        reason: note,
      });
      await enqueueWalletNotificationTx(tx, {
        userId: order.userId,
        jobKey: `wallet:refund:${order.id}`,
        status: "REFUND",
        amount: row.amount,
        balanceAfter: posted.balanceAfter,
      });
      await notifyRefundTx(tx, order.id, id, "REFUNDED", note, now);
      return { status: "REFUNDED" };
    }

    // Akun pembeli terhapus setelah mengajukan → tidak ada saldo tujuan.
    if (row.destination === "BALANCE") throw new RefundReviewError("ORDER_BUSY");
    await closeOpenManualTasks(tx, order.id, now);
    await writeAudit(tx, actor, {
      action: "refund_approve",
      entity: "RefundRequest",
      entityId: id,
      before: { status: before, orderStatus: order.status },
      after: { status: "APPROVED", amount: row.amount.toString(), destination: "TRANSFER" },
      reason: note,
    });
    await notifyRefundTx(tx, order.id, id, "APPROVED", note, now);
    return { status: "APPROVED" };
  });
}

/** Finance/Owner: dana sudah ditransfer; bukti transfer wajib. */
export async function payRefundRequest(
  actor: Actor,
  id: string,
  proofKeyInput: string,
  now = new Date(),
): Promise<void> {
  assertCan(actor.role, "orders.refundManual");
  const proofKey = proofKeyInput.trim();
  if (!proofKey) throw new RefundReviewError("PROOF_REQUIRED");
  await db.$transaction(async (tx) => {
    const { row } = await moveRequest(tx, id, ["APPROVED"], { status: "REFUNDED", proofKey });
    const { order } = row;
    assertOrderRefundable(order.status);
    await settleRefundTx(tx, order.id, {
      destination: "TRANSFER",
      now,
      cmsUserId: actor.id,
      proofKey,
    });
    await transitionOrder(tx, order.id, "REFUNDED", `cms:${actor.id}`, {
      type: "MANUAL_REFUND_BANK",
      data: { amount: row.amount.toString(), requestId: id, proofKey },
    });
    await writeAudit(tx, actor, {
      action: "refund_paid",
      entity: "RefundRequest",
      entityId: id,
      before: { status: "APPROVED", orderStatus: order.status },
      after: { status: "REFUNDED", amount: row.amount.toString(), proofKey },
    });
    await notifyRefundTx(tx, order.id, id, "REFUNDED", row.reviewNote, now);
  });
}

function assertOrderRefundable(status: string): void {
  if (status === "REFUNDED") throw new RefundReviewError("ALREADY_REFUNDED");
  // Sedang dikirim supplier / tertahan: tunggu hasilnya supaya item dan dana tidak dobel.
  if (status !== "SUCCESS" && status !== "FAILED" && status !== "MANUAL_QUEUE") {
    throw new RefundReviewError("ORDER_BUSY");
  }
}
