import "server-only";

import { Prisma } from "@/generated/prisma/client";

import type { Actor } from "../audit";
import { db } from "../db";
import { assertCan, can } from "../policy";

const WIB_MS = 7 * 3600_000;
const DAY_MS = 24 * 3600_000;

function wibDayKey(date: Date): string {
  const d = new Date(date.getTime() + WIB_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function wibMidnightUtc(date: Date): Date {
  const key = wibDayKey(date);
  return new Date(`${key}T00:00:00+07:00`);
}

function pctDelta(curr: bigint, prev: bigint): number | null {
  if (prev === 0n) return curr > 0n ? 100 : 0;
  return Number(((curr - prev) * 100n) / prev);
}

/** Awal bulan WIB (UTC) untuk `date`, digeser `offset` bulan. */
export function wibMonthStart(date: Date, offset = 0): Date {
  const d = new Date(date.getTime() + WIB_MS);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + offset;
  const first = new Date(Date.UTC(y, m, 1));
  return new Date(first.getTime() - WIB_MS);
}

type MonthAgg = { orders: number; revenue: bigint; cost: bigint };

async function monthAggregate(from: Date, to: Date): Promise<MonthAgg> {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  const orderT = Prisma.raw(`"${schema}"."Order"`);
  const lineT = Prisma.raw(`"${schema}"."OrderLine"`);
  const [o] = await db.$queryRaw<{ orders: bigint; revenue: bigint | null }[]>(
    Prisma.sql`SELECT COUNT(*)::bigint AS orders, SUM(total)::bigint AS revenue FROM ${orderT}
      WHERE NOT internal AND status = 'SUCCESS' AND COALESCE("completedAt", "createdAt") >= ${from}
      AND COALESCE("completedAt", "createdAt") < ${to}`,
  );
  const [c] = await db.$queryRaw<{ cost: bigint | null }[]>(
    Prisma.sql`SELECT SUM(l."costPrice" * l.qty)::bigint AS cost FROM ${lineT} l
      JOIN ${orderT} o ON o.id = l."orderId"
      WHERE NOT o.internal AND o.status = 'SUCCESS' AND COALESCE(o."completedAt", o."createdAt") >= ${from}
      AND COALESCE(o."completedAt", o."createdAt") < ${to}`,
  );
  return { orders: Number(o?.orders ?? 0n), revenue: o?.revenue ?? 0n, cost: c?.cost ?? 0n };
}

/**
 * Akun internal toko tidak dihitung (D-054). Ringkasan bulan berjalan (feedback klien, OI-18): pesanan sukses, omzet, modal, laba kotor,
 * total pengguna. Pembanding = periode yang sama di bulan lalu (MTD vs MTD).
 */
export async function getCmsMonthlySummary(actor: Actor, now = new Date()) {
  assertCan(actor.role, "dashboard.view");
  const start = wibMonthStart(now);
  const prevStart = wibMonthStart(now, -1);
  const prevEnd = new Date(
    Math.min(prevStart.getTime() + (now.getTime() - start.getTime()), start.getTime()),
  );
  const [cur, prev, users, newUsers, prevNewUsers] = await Promise.all([
    monthAggregate(start, new Date(now.getTime() + 1)),
    monthAggregate(prevStart, prevEnd),
    db.user.count(),
    db.user.count({ where: { createdAt: { gte: start, lte: now } } }),
    db.user.count({ where: { createdAt: { gte: prevStart, lt: prevEnd } } }),
  ]);
  return {
    monthStart: start,
    orders: cur.orders,
    ordersDeltaPct: pctDelta(BigInt(cur.orders), BigInt(prev.orders)),
    revenue: cur.revenue,
    revenueDeltaPct: pctDelta(cur.revenue, prev.revenue),
    cost: cur.cost,
    costDeltaPct: pctDelta(cur.cost, prev.cost),
    grossProfit: cur.revenue - cur.cost,
    users,
    newUsers,
    newUsersDeltaPct: pctDelta(BigInt(newUsers), BigInt(prevNewUsers)),
  };
}

export type DashboardSeriesPoint = {
  date: string;
  shortLabel: string;
  current: number;
  previous: number;
};

export async function getCmsDashboardData(actor: Actor, now = new Date()) {
  assertCan(actor.role, "dashboard.view");

  const todayStart = wibMidnightUtc(now);
  const yesterdayStart = new Date(todayStart.getTime() - DAY_MS);
  const windowStart = new Date(todayStart.getTime() - 59 * DAY_MS);

  const [orders60d, todayFailed, needsActionRows, needsActionCount, suppliers, alerts] =
    await Promise.all([
      db.order.findMany({
        where: {
          internal: false,
          status: { in: ["PAID", "PROCESSING", "MANUAL_QUEUE", "SUCCESS"] },
          createdAt: { gte: windowStart, lte: now },
        },
        select: {
          id: true,
          status: true,
          subtotal: true,
          total: true,
          paidAt: true,
          completedAt: true,
          createdAt: true,
          lines: { select: { unitPrice: true, costPrice: true, qty: true } },
        },
      }),
      db.order.count({
        where: { status: "FAILED", updatedAt: { gte: todayStart, lte: now } },
      }),
      db.order.findMany({
        where: { status: { in: ["ON_HOLD", "FAILED"] } },
        orderBy: [{ createdAt: "desc" }],
        take: 10,
        include: { lines: { take: 1, select: { gameNameId: true, skuNameId: true } } },
      }),
      db.order.count({ where: { status: { in: ["ON_HOLD", "FAILED"] } } }),
      db.supplier.findMany({
        where: { active: true },
        orderBy: [{ name: "asc" }],
        select: { id: true, code: true, name: true, balance: true, lowBalanceThreshold: true },
      }),
      db.adminAlert.findMany({
        where: {
          resolvedAt: null,
          // Serangan & keutuhan data hanya untuk Owner (D-077).
          ...(!can(actor.role, "security.view") && { entity: { notIn: ["Ip", "Integrity"] } }),
        },
        orderBy: [{ createdAt: "desc" }],
        take: 6,
      }),
    ]);

  const dailyRev = new Map<string, bigint>();
  let todayRev = 0n;
  let yesterdayRev = 0n;
  let todayProfit = 0n;
  let yesterdayProfit = 0n;
  let todaySuccess = 0;
  let yesterdaySuccess = 0;
  let todayDeliverySum = 0;
  let todayDeliveryCount = 0;

  for (const o of orders60d) {
    const refTime = o.paidAt ?? o.createdAt;
    const key = wibDayKey(refTime);
    dailyRev.set(key, (dailyRev.get(key) ?? 0n) + o.total);

    let gross = 0n;
    for (const l of o.lines) {
      gross += (l.unitPrice - l.costPrice) * BigInt(l.qty);
    }

    if (refTime >= todayStart) {
      todayRev += o.total;
      if (o.status === "SUCCESS") {
        todaySuccess += 1;
        todayProfit += gross;
        if (o.paidAt && o.completedAt) {
          todayDeliverySum += Math.max(
            1,
            Math.round((o.completedAt.getTime() - o.paidAt.getTime()) / 1000),
          );
          todayDeliveryCount += 1;
        }
      }
    } else if (refTime >= yesterdayStart && refTime < todayStart) {
      yesterdayRev += o.total;
      if (o.status === "SUCCESS") {
        yesterdaySuccess += 1;
        yesterdayProfit += gross;
      }
    }
  }

  const series30d: DashboardSeriesPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const dCurr = new Date(todayStart.getTime() - i * DAY_MS);
    const dPrev = new Date(todayStart.getTime() - (i + 30) * DAY_MS);
    const currKey = wibDayKey(dCurr);
    const prevKey = wibDayKey(dPrev);
    series30d.push({
      date: currKey,
      shortLabel: currKey.slice(5),
      current: Number(dailyRev.get(currKey) ?? 0n),
      previous: Number(dailyRev.get(prevKey) ?? 0n),
    });
  }

  const avgDeliverySeconds =
    todayDeliveryCount > 0 ? Math.round(todayDeliverySum / todayDeliveryCount) : 0;

  return {
    kpis: {
      todayRevenue: todayRev,
      yesterdayRevenue: yesterdayRev,
      revenueDeltaPct: pctDelta(todayRev, yesterdayRev),
      todayProfit,
      yesterdayProfit,
      profitDeltaPct: pctDelta(todayProfit, yesterdayProfit),
      todaySuccess,
      yesterdaySuccess,
      successDeltaPct: pctDelta(BigInt(todaySuccess), BigInt(yesterdaySuccess)),
      todayFailed,
      avgDeliverySeconds,
      needsActionCount,
      unresolvedAlertsCount: alerts.length,
    },
    series30d,
    needsActionRows: needsActionRows.map((o) => ({
      id: o.id,
      invoice: o.invoice,
      status: o.status,
      gameName: o.lines[0]?.gameNameId ?? "—",
      skuName: o.lines[0]?.skuNameId ?? "—",
      total: o.total,
      createdAt: o.createdAt,
    })),
    suppliers: suppliers.map((s) => {
      const thresh = s.lowBalanceThreshold > 0n ? s.lowBalanceThreshold : 100_000n;
      const ratioPct = Math.min(100, Number((s.balance * 100n) / (thresh * 5n)));
      return {
        ...s,
        isLow: s.balance <= s.lowBalanceThreshold,
        ratioPct,
      };
    }),
    alerts,
  };
}
