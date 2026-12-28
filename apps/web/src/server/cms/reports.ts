import "server-only";

import type { Actor } from "../audit";
import { db } from "../db";
import { assertCan } from "../policy";

const WIB_MS = 7 * 3600_000;
const DAY_MS = 24 * 3600_000;

export function wibDateString(date: Date): string {
  const d = new Date(date.getTime() + WIB_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function resolveReportRange(fromRaw?: string, toRaw?: string, now = new Date()) {
  const todayStr = wibDateString(now);
  const defaultFrom = wibDateString(new Date(now.getTime() - 29 * DAY_MS));
  const fromStr = fromRaw && /^\d{4}-\d{2}-\d{2}$/.test(fromRaw) ? fromRaw : defaultFrom;
  const toStr = toRaw && /^\d{4}-\d{2}-\d{2}$/.test(toRaw) ? toRaw : todayStr;
  return {
    fromStr,
    toStr,
    from: new Date(`${fromStr}T00:00:00+07:00`),
    to: new Date(`${toStr}T23:59:59.999+07:00`),
  };
}

export async function getSalesReport(
  actor: Actor,
  opts: { from?: string; to?: string } = {},
  now = new Date(),
) {
  assertCan(actor.role, "reports.view");
  const range = resolveReportRange(opts.from, opts.to, now);
  const orders = await db.order.findMany({
    // Akun internal toko tidak dihitung omzet (D-054).
    where: { internal: false, createdAt: { gte: range.from, lte: range.to } },
    select: {
      createdAt: true,
      status: true,
      subtotal: true,
      promoDiscount: true,
      pointsDiscount: true,
      fee: true,
      total: true,
    },
    orderBy: [{ createdAt: "desc" }],
  });

  const byDay = new Map<
    string,
    {
      date: string;
      orderCount: number;
      successCount: number;
      subtotal: bigint;
      promoDiscount: bigint;
      pointsDiscount: bigint;
      fee: bigint;
      revenue: bigint;
    }
  >();

  let totalOrders = 0;
  let totalSuccess = 0;
  let totalRevenue = 0n;

  for (const o of orders) {
    const key = wibDateString(o.createdAt);
    const cur = byDay.get(key) ?? {
      date: key,
      orderCount: 0,
      successCount: 0,
      subtotal: 0n,
      promoDiscount: 0n,
      pointsDiscount: 0n,
      fee: 0n,
      revenue: 0n,
    };
    cur.orderCount += 1;
    totalOrders += 1;
    if (o.status === "SUCCESS") {
      cur.successCount += 1;
      cur.subtotal += o.subtotal;
      cur.promoDiscount += o.promoDiscount;
      cur.pointsDiscount += o.pointsDiscount;
      cur.fee += o.fee;
      cur.revenue += o.total;
      totalSuccess += 1;
      totalRevenue += o.total;
    }
    byDay.set(key, cur);
  }

  return {
    range,
    totals: { totalOrders, totalSuccess, totalRevenue },
    rows: [...byDay.values()].sort((a, b) => b.date.localeCompare(a.date)),
  };
}

export async function getProfitReport(
  actor: Actor,
  opts: { from?: string; to?: string } = {},
  now = new Date(),
) {
  assertCan(actor.role, "reports.view");
  const range = resolveReportRange(opts.from, opts.to, now);
  const lines = await db.orderLine.findMany({
    where: {
      order: {
        internal: false,
        status: "SUCCESS",
        completedAt: { gte: range.from, lte: range.to },
      },
    },
    select: {
      skuId: true,
      gameNameId: true,
      skuNameId: true,
      qty: true,
      unitPrice: true,
      costPrice: true,
      sku: { select: { code: true } },
    },
  });

  const bySku = new Map<
    string,
    {
      skuId: string;
      skuCode: string;
      gameName: string;
      skuName: string;
      soldQty: number;
      revenue: bigint;
      cost: bigint;
      profit: bigint;
      marginBp: number;
    }
  >();

  let totalRevenue = 0n;
  let totalCost = 0n;
  let totalProfit = 0n;

  for (const l of lines) {
    const rev = l.unitPrice * BigInt(l.qty);
    const cost = l.costPrice * BigInt(l.qty);
    const prof = rev - cost;
    totalRevenue += rev;
    totalCost += cost;
    totalProfit += prof;

    const cur = bySku.get(l.skuId) ?? {
      skuId: l.skuId,
      skuCode: l.sku.code,
      gameName: l.gameNameId,
      skuName: l.skuNameId,
      soldQty: 0,
      revenue: 0n,
      cost: 0n,
      profit: 0n,
      marginBp: 0,
    };
    cur.soldQty += l.qty;
    cur.revenue += rev;
    cur.cost += cost;
    cur.profit += prof;
    cur.marginBp = cur.revenue > 0n ? Number((cur.profit * 10_000n) / cur.revenue) : 0;
    bySku.set(l.skuId, cur);
  }

  return {
    range,
    totals: { totalRevenue, totalCost, totalProfit },
    rows: [...bySku.values()].sort((a, b) =>
      b.profit > a.profit ? 1 : b.profit < a.profit ? -1 : 0,
    ),
  };
}

export async function getMethodReport(
  actor: Actor,
  opts: { from?: string; to?: string } = {},
  now = new Date(),
) {
  assertCan(actor.role, "reports.view");
  const range = resolveReportRange(opts.from, opts.to, now);
  const payments = await db.payment.findMany({
    where: { order: { internal: false }, createdAt: { gte: range.from, lte: range.to } },
    select: {
      methodCode: true,
      status: true,
      amount: true,
      method: { select: { nameId: true, group: true } },
      order: { select: { fee: true, status: true } },
    },
  });

  const byMethod = new Map<
    string,
    {
      methodCode: string;
      methodName: string;
      group: string;
      txCount: number;
      paidCount: number;
      paidAmount: bigint;
      feeAmount: bigint;
    }
  >();

  let totalPaid = 0n;
  for (const p of payments) {
    const cur = byMethod.get(p.methodCode) ?? {
      methodCode: p.methodCode,
      methodName: p.method.nameId,
      group: p.method.group,
      txCount: 0,
      paidCount: 0,
      paidAmount: 0n,
      feeAmount: 0n,
    };
    cur.txCount += 1;
    if (p.status === "PAID") {
      cur.paidCount += 1;
      cur.paidAmount += p.amount;
      cur.feeAmount += p.order.fee;
      totalPaid += p.amount;
    }
    byMethod.set(p.methodCode, cur);
  }

  return {
    range,
    totals: { totalPaid, count: payments.length },
    rows: [...byMethod.values()].sort((a, b) =>
      b.paidAmount > a.paidAmount ? 1 : b.paidAmount < a.paidAmount ? -1 : 0,
    ),
  };
}

export async function getSupplierReport(
  actor: Actor,
  opts: { from?: string; to?: string } = {},
  now = new Date(),
) {
  assertCan(actor.role, "reports.view");
  const range = resolveReportRange(opts.from, opts.to, now);
  const [suppliers, fulfillments] = await Promise.all([
    db.supplier.findMany({
      orderBy: [{ name: "asc" }],
      select: { id: true, code: true, name: true, balance: true, active: true },
    }),
    db.fulfillment.findMany({
      where: { createdAt: { gte: range.from, lte: range.to }, supplierId: { not: null } },
      select: {
        supplierId: true,
        status: true,
        orderLine: { select: { costPrice: true, qty: true } },
      },
    }),
  ]);

  const stats = new Map<
    string,
    { total: number; successCount: number; failedCount: number; totalCost: bigint }
  >();
  for (const f of fulfillments) {
    if (!f.supplierId) continue;
    const cur = stats.get(f.supplierId) ?? {
      total: 0,
      successCount: 0,
      failedCount: 0,
      totalCost: 0n,
    };
    cur.total += 1;
    if (f.status === "SUCCESS") {
      cur.successCount += 1;
      cur.totalCost += f.orderLine.costPrice * BigInt(f.orderLine.qty);
    } else if (f.status === "FAILED") {
      cur.failedCount += 1;
    }
    stats.set(f.supplierId, cur);
  }

  const rows = suppliers.map((s) => {
    const st = stats.get(s.id) ?? { total: 0, successCount: 0, failedCount: 0, totalCost: 0n };
    return {
      id: s.id,
      code: s.code,
      name: s.name,
      balance: s.balance,
      active: s.active,
      totalAttempts: st.total,
      successCount: st.successCount,
      failedCount: st.failedCount,
      totalCost: st.totalCost,
    };
  });

  return { range, rows };
}

export async function getManualReport(
  actor: Actor,
  opts: { from?: string; to?: string } = {},
  now = new Date(),
) {
  assertCan(actor.role, "reports.view");
  const range = resolveReportRange(opts.from, opts.to, now);
  const tasks = await db.manualTask.findMany({
    where: { createdAt: { gte: range.from, lte: range.to } },
    orderBy: [{ createdAt: "desc" }],
    include: {
      assignee: { select: { name: true } },
      orderLine: {
        select: {
          gameNameId: true,
          skuNameId: true,
          order: { select: { id: true, invoice: true, createdAt: true } },
        },
      },
    },
    take: 200,
  });

  let doneCount = 0;
  let failedCount = 0;
  let onTimeCount = 0;
  let overdueCount = 0;
  let durationMinSum = 0;

  const rows = tasks.map((t) => {
    const completedAt = t.completedAt;
    const isOverdue = completedAt
      ? completedAt > t.slaDueAt
      : t.status !== "DONE" && t.status !== "FAILED" && now > t.slaDueAt;
    const durationMin = completedAt
      ? Math.max(1, Math.round((completedAt.getTime() - t.createdAt.getTime()) / 60_000))
      : null;

    if (t.status === "DONE") {
      doneCount += 1;
      if (isOverdue) overdueCount += 1;
      else onTimeCount += 1;
      if (durationMin !== null) durationMinSum += durationMin;
    } else if (t.status === "FAILED") {
      failedCount += 1;
    } else if (isOverdue) {
      overdueCount += 1;
    }

    return {
      id: t.id,
      orderId: t.orderLine.order.id,
      invoice: t.orderLine.order.invoice,
      gameName: t.orderLine.gameNameId,
      skuName: t.orderLine.skuNameId,
      assignee: t.assignee?.name ?? "—",
      status: t.status,
      onTime: !isOverdue,
      durationMin,
      slaDueAt: t.slaDueAt,
      completedAt: t.completedAt,
    };
  });

  return {
    range,
    totals: {
      total: tasks.length,
      doneCount,
      failedCount,
      onTimeCount,
      overdueCount,
      avgMinutes: doneCount > 0 ? Math.round(durationMinSum / doneCount) : 0,
    },
    rows,
  };
}
