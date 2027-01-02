import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { PointEntryType } from "@/generated/prisma/enums";

import { pointsForNet } from "@/lib/checkout/totals";

import { db, type Tx } from "../db";
import { getStoreSettings } from "../settings";

export class InsufficientPointsError extends Error {
  readonly code = "INSUFFICIENT_POINTS";
  constructor(
    readonly available: number,
    readonly required: number,
  ) {
    super(`Poin tidak cukup: tersedia ${available}, butuh ${required}`);
  }
}

function safeSchema(): string {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  return schema;
}

function addMonths(date: Date, months: number): Date {
  const out = new Date(date.getTime());
  out.setUTCMonth(out.getUTCMonth() + months);
  return out;
}

async function lockUserPoints(tx: Tx, userId: string): Promise<number> {
  const schema = safeSchema();
  const userTable = Prisma.raw(`"${schema}"."User"`);
  const rows = await tx.$queryRaw<{ pointBalance: number }[]>(
    Prisma.sql`SELECT "pointBalance" FROM ${userTable} WHERE "id" = ${userId} FOR UPDATE`,
  );
  if (!rows[0]) throw new Error("User tidak ditemukan saat mengunci poin");
  return rows[0].pointBalance;
}

const RELEASE_GRACE_MS = 7 * 86_400_000;

/** Pesanan yang poinnya sudah kembali dan tidak lagi dalam masa tenggang. */
async function releasedOrderIds(
  tx: Tx,
  entries: readonly { refType: string; refId: string; createdAt: Date }[],
  now: Date,
): Promise<Set<string>> {
  const releases = entries.filter((e) => e.refType === "ORDER_RELEASE");
  if (releases.length === 0) return new Set();
  const refunded = new Set(
    (
      await tx.order.findMany({
        where: { id: { in: releases.map((e) => e.refId) }, status: { in: ["REFUNDED", "FAILED"] } },
        select: { id: true },
      })
    ).map((o) => o.id),
  );
  return new Set(
    releases
      .filter(
        (e) => !refunded.has(e.refId) || now.getTime() - e.createdAt.getTime() > RELEASE_GRACE_MS,
      )
      .map((e) => e.refId),
  );
}

/**
 * Kedaluwarsa poin FIFO untuk satu pengguna di dalam transaksi ber-row-lock `User`.
 * Menghitung sisa tiap batch `EARN` secara berurutan terhadap total `REDEEM` + `EXPIRE` +
 * `ADJUST < 0`, lalu mencatat `PointEntry(EXPIRE)` append-only untuk batch yang sudah lewat `expiresAt`.
 */
export async function expireDuePointsForUserTx(
  tx: Tx,
  userId: string,
  now = new Date(),
): Promise<{ expiredPoints: number; balanceAfter: number }> {
  const currentBalance = await lockUserPoints(tx, userId);

  const entries = await tx.pointEntry.findMany({
    where: { userId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  const earnBatches = entries
    .filter((e) => e.type === "EARN" && e.points > 0)
    .map((e) => ({ id: e.id, points: e.points, expiresAt: e.expiresAt }));

  // Poin yang ditukar lalu dikembalikan tidak lagi dihitung "terpakai", jadi masa berlaku aslinya
  // tetap jalan: memesan tanpa membayar tidak bisa memperpanjang umur poin (D-075). Pesanan yang
  // sempat dibayar lalu direfund mendapat masa tenggang.
  const released = await releasedOrderIds(tx, entries, now);
  let totalConsumed = entries
    .filter((e) => e.points < 0 && e.type !== "EXPIRE")
    .filter((e) => !(e.type === "REDEEM" && e.refType === "ORDER" && released.has(e.refId)))
    .reduce((sum, e) => sum + Math.abs(e.points), 0);

  // `EXPIRE` dicatat per batch; kedaluwarsa susulan memakai akhiran `:n`.
  const expiredByBatch = new Map<string, { points: number; times: number }>();
  for (const e of entries) {
    if (e.type !== "EXPIRE") continue;
    const batchId = e.refId.split(":")[0]!;
    const cur = expiredByBatch.get(batchId) ?? { points: 0, times: 0 };
    expiredByBatch.set(batchId, {
      points: cur.points + Math.abs(e.points),
      times: cur.times + 1,
    });
  }

  let expiredNow = 0;
  let runningBalance = currentBalance;

  for (const batch of earnBatches) {
    const before = expiredByBatch.get(batch.id) ?? { points: 0, times: 0 };
    const capacity = Math.max(0, batch.points - before.points);
    const usedFromBatch = Math.min(capacity, totalConsumed);
    totalConsumed -= usedFromBatch;
    const remaining = capacity - usedFromBatch;

    if (remaining > 0 && batch.expiresAt && batch.expiresAt <= now) {
      const deduct = Math.min(remaining, runningBalance);
      if (deduct > 0) {
        await tx.pointEntry.create({
          data: {
            userId,
            type: "EXPIRE",
            points: -deduct,
            refType: "EXPIRE",
            refId: before.times === 0 ? batch.id : `${batch.id}:${before.times}`,
            note: "Kedaluwarsa FIFO",
          },
        });
        runningBalance -= deduct;
        expiredNow += deduct;
      }
    }
  }

  if (expiredNow > 0) {
    await tx.user.update({
      where: { id: userId },
      data: { pointBalance: runningBalance },
    });
  }

  return { expiredPoints: expiredNow, balanceAfter: runningBalance };
}

/**
 * Post mutasi poin append-only dengan row lock pada `User` dan sinkronisasi kedaluwarsa FIFO.
 */
export async function postPointEntry(
  tx: Tx,
  input: {
    userId: string;
    type: PointEntryType;
    points: number;
    expiresAt?: Date | null;
    refType: string;
    refId: string;
    note?: string;
    now?: Date;
  },
): Promise<{ duplicate: boolean; balanceAfter: number }> {
  if (input.points === 0) throw new Error("Jumlah mutasi poin tidak boleh 0");

  const existing = await tx.pointEntry.findUnique({
    where: {
      userId_refType_refId_type: {
        userId: input.userId,
        refType: input.refType,
        refId: input.refId,
        type: input.type,
      },
    },
    select: { id: true },
  });
  if (existing) {
    const u = await tx.user.findUniqueOrThrow({
      where: { id: input.userId },
      select: { pointBalance: true },
    });
    return { duplicate: true, balanceAfter: u.pointBalance };
  }

  const { balanceAfter: cur } = await expireDuePointsForUserTx(
    tx,
    input.userId,
    input.now ?? new Date(),
  );
  const next = cur + input.points;
  if (next < 0) {
    throw new InsufficientPointsError(cur, -input.points);
  }

  await tx.pointEntry.create({
    data: {
      userId: input.userId,
      type: input.type,
      points: input.points,
      expiresAt: input.expiresAt ?? null,
      refType: input.refType,
      refId: input.refId,
      note: (input.note ?? "").trim().slice(0, 300),
    },
  });

  await tx.user.update({
    where: { id: input.userId },
    data: { pointBalance: next },
  });

  return { duplicate: false, balanceAfter: next };
}

/** Kredit poin ketika order mencapai `SUCCESS` (pengguna terdaftar, tanpa pemakaian poin). */
export async function earnPointsForOrder(
  tx: Tx,
  orderId: string,
  now = new Date(),
): Promise<number> {
  const settings = await getStoreSettings(tx);
  if (!settings.pointsEarnEnabled) return 0;

  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: {
      lines: {
        take: 1,
        include: { game: { include: { category: { select: { pointRateBp: true } } } } },
      },
    },
  });
  if (!order || !order.userId || order.pointsEarned > 0) return 0;

  const rateBp = order.lines[0]?.game.category.pointRateBp ?? 0;
  if (rateBp <= 0) return 0;

  const netBase = order.subtotal > order.promoDiscount ? order.subtotal - order.promoDiscount : 0n;
  const pts = pointsForNet(netBase, rateBp, settings.pointsValueIdr, order.pointsUsed);
  if (!Number.isFinite(pts) || pts <= 0) return 0;

  const res = await postPointEntry(tx, {
    userId: order.userId,
    type: "EARN",
    points: pts,
    expiresAt: addMonths(now, settings.pointsExpireMonths),
    refType: "ORDER",
    refId: order.id,
    note: order.invoice,
    now,
  });

  if (!res.duplicate) {
    await tx.order.update({ where: { id: order.id }, data: { pointsEarned: pts } });
  }
  return res.duplicate ? 0 : pts;
}

/** Kembalikan poin yang sempat ditukar jika order kedaluwarsa, dibatalkan, atau di-refund. */
export async function releaseOrderPoints(
  tx: Tx,
  orderId: string,
  now = new Date(),
): Promise<number> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: { id: true, invoice: true, userId: true, pointsUsed: true },
  });
  if (!order || !order.userId || order.pointsUsed <= 0) return 0;

  const res = await postPointEntry(tx, {
    userId: order.userId,
    type: "ADJUST",
    points: order.pointsUsed,
    refType: "ORDER_RELEASE",
    refId: order.id,
    note: order.invoice,
    now,
  });
  return res.duplicate ? 0 : order.pointsUsed;
}

/**
 * Tarik poin hadiah pesanan yang dananya dikembalikan (D-068). Saldo poin tidak boleh minus,
 * jadi poin yang sudah terpakai tidak ditagih.
 */
export async function revokeEarnedPoints(
  tx: Tx,
  orderId: string,
  now = new Date(),
): Promise<number> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: { id: true, invoice: true, userId: true, pointsEarned: true },
  });
  if (!order || !order.userId || order.pointsEarned <= 0) return 0;

  const { balanceAfter } = await expireDuePointsForUserTx(tx, order.userId, now);
  const take = Math.min(balanceAfter, order.pointsEarned);
  if (take <= 0) return 0;
  const res = await postPointEntry(tx, {
    userId: order.userId,
    type: "ADJUST",
    points: -take,
    refType: "ORDER_REFUND",
    refId: order.id,
    note: order.invoice,
    now,
  });
  return res.duplicate ? 0 : take;
}

/** Cron job kedaluwarsa poin FIFO untuk semua pengguna dengan batch lewat tenggat. */
export async function expireDuePoints(
  now = new Date(),
): Promise<{ usersChecked: number; pointsExpired: number }> {
  const candidates = await db.pointEntry.findMany({
    where: { type: "EARN", expiresAt: { lte: now } },
    distinct: ["userId"],
    select: { userId: true },
    take: 200,
  });

  let pointsExpired = 0;
  for (const row of candidates) {
    const out = await db.$transaction((tx) => expireDuePointsForUserTx(tx, row.userId, now));
    pointsExpired += out.expiredPoints;
  }
  return { usersChecked: candidates.length, pointsExpired };
}

export async function getAvailablePoints(userId: string, now = new Date()): Promise<number> {
  const res = await db.$transaction((tx) => expireDuePointsForUserTx(tx, userId, now));
  return res.balanceAfter;
}

export async function listPointEntries(userId: string, take = 50) {
  return db.pointEntry.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }],
    take: Math.min(200, Math.max(1, take)),
  });
}
