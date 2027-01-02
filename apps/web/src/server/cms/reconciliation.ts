import "server-only";

import { writeAudit, type Actor } from "../audit";
import { db } from "../db";
import { assertCan } from "../policy";

export type ReconCategory =
  | "MATCHED"
  | "PAID_WITHOUT_ORDER"
  | "ORDER_SUCCESS_NO_SUPPLIER"
  | "AMOUNT_MISMATCH"
  | "SUPPLIER_SUCCESS_ORDER_FAILED";

export type GatewayCsvRow = {
  gatewayRef: string;
  amount: bigint;
  status: string;
};

/** Parse CSV settlement gateway sederhana: `gatewayRef,amount,status` (opsional header). */
export function parseGatewayCsv(raw: string): GatewayCsvRow[] {
  const out: GatewayCsvRow[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const cols = trimmed.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const ref = cols[0] ?? "";
    const amtRaw = (cols[1] ?? "").replace(/[._\s]/g, "");
    const status = (cols[2] ?? "PAID").toUpperCase();
    if (!ref || !/^\d+$/.test(amtRaw)) continue;
    out.push({ gatewayRef: ref, amount: BigInt(amtRaw), status });
  }
  return out;
}

export type ReconRow = {
  key: string;
  category: ReconCategory;
  gatewayRef: string;
  gatewayStatus: string;
  gatewayAmount: bigint | null;
  orderId: string | null;
  invoice: string;
  orderStatus: string;
  orderTotal: bigint | null;
  supplierRef: string;
  supplierStatus: string;
};

export async function runDailyReconciliation(
  actor: Actor,
  input: { date?: string; gatewayCsv?: string },
  now = new Date(),
) {
  assertCan(actor.role, "reports.view");
  const wibNow = new Date(now.getTime() + 7 * 3600_000);
  const fallbackDate = `${wibNow.getUTCFullYear()}-${String(wibNow.getUTCMonth() + 1).padStart(2, "0")}-${String(wibNow.getUTCDate()).padStart(2, "0")}`;
  const dateStr = input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : fallbackDate;

  const dayStart = new Date(`${dateStr}T00:00:00+07:00`);
  const dayEnd = new Date(`${dateStr}T23:59:59.999+07:00`);

  const [orders, csvRows, lastRun] = await Promise.all([
    db.order.findMany({
      where: {
        OR: [
          { paidAt: { gte: dayStart, lte: dayEnd } },
          {
            createdAt: { gte: dayStart, lte: dayEnd },
            status: { notIn: ["AWAITING_PAYMENT", "EXPIRED", "CANCELLED"] },
          },
        ],
      },
      orderBy: [{ createdAt: "desc" }],
      include: {
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
        lines: {
          take: 1,
          include: {
            sku: { select: { deliveryType: true } },
            fulfillments: { orderBy: { attempt: "desc" }, take: 1 },
            manualTask: true,
          },
        },
      },
    }),
    Promise.resolve(input.gatewayCsv ? parseGatewayCsv(input.gatewayCsv) : []),
    db.reconciliationRun.findUnique({
      where: { date: dateStr },
      include: { reviewedBy: { select: { name: true } } },
    }),
  ]);

  const csvMap = new Map(csvRows.map((r) => [r.gatewayRef, r]));
  const seenRefs = new Set<string>();
  const rows: ReconRow[] = [];

  for (const o of orders) {
    const pay = o.payments[0];
    const line = o.lines[0];
    const f = line?.fulfillments[0];
    const mt = line?.manualTask;
    const isManual = line?.sku.deliveryType === "MANUAL";

    const gwRef = pay?.gatewayRef ?? "";
    if (gwRef) seenRefs.add(gwRef);
    const csvHit = gwRef ? csvMap.get(gwRef) : undefined;
    const gwAmt = csvHit ? csvHit.amount : pay ? (pay.paidAmount ?? pay.amount) : null;
    const gwSt = csvHit ? csvHit.status : pay ? pay.status : "NONE";

    const supplierOk = isManual ? mt?.status === "DONE" : f?.status === "SUCCESS";
    const supplierRef = isManual
      ? (mt?.proofKey ?? "MANUAL")
      : f?.supplierRef || f?.attemptRef || "—";
    const supplierStatus = isManual ? (mt?.status ?? "NONE") : (f?.status ?? "NONE");

    let category: ReconCategory = "MATCHED";
    if (
      gwSt === "PAID" &&
      (o.status === "AWAITING_PAYMENT" || o.status === "EXPIRED" || o.status === "CANCELLED")
    ) {
      category = "PAID_WITHOUT_ORDER";
    } else if (o.status === "ON_HOLD" || (gwAmt !== null && gwAmt !== o.total)) {
      category = "AMOUNT_MISMATCH";
    } else if (supplierOk && (o.status === "FAILED" || o.status === "REFUNDED")) {
      category = "SUPPLIER_SUCCESS_ORDER_FAILED";
    } else if (o.status === "SUCCESS" && !supplierOk) {
      category = "ORDER_SUCCESS_NO_SUPPLIER";
    }

    rows.push({
      key: o.id,
      category,
      gatewayRef: gwRef || "—",
      gatewayStatus: gwSt,
      gatewayAmount: gwAmt,
      orderId: o.id,
      invoice: o.invoice,
      orderStatus: o.status,
      orderTotal: o.total,
      supplierRef,
      supplierStatus,
    });
  }

  for (const csv of csvRows) {
    if (seenRefs.has(csv.gatewayRef)) continue;
    rows.push({
      key: `csv:${csv.gatewayRef}`,
      category: "PAID_WITHOUT_ORDER",
      gatewayRef: csv.gatewayRef,
      gatewayStatus: csv.status,
      gatewayAmount: csv.amount,
      orderId: null,
      invoice: "—",
      orderStatus: "NONE",
      orderTotal: null,
      supplierRef: "—",
      supplierStatus: "NONE",
    });
  }

  const matchedCount = rows.filter((r) => r.category === "MATCHED").length;
  const mismatchCount = rows.length - matchedCount;

  return {
    date: dateStr,
    summary: {
      gatewayTotalCount:
        csvRows.length > 0 ? csvRows.length : rows.filter((r) => r.gatewayStatus === "PAID").length,
      orderPaidCount: orders.length,
      supplierSuccessCount: rows.filter(
        (r) => r.supplierStatus === "SUCCESS" || r.supplierStatus === "DONE",
      ).length,
      matchedCount,
      mismatchCount,
    },
    rows,
    lastRun,
  };
}

export async function markReconciliationReviewed(
  actor: Actor,
  input: {
    date: string;
    gatewayTotalCount: number;
    orderPaidCount: number;
    supplierSuccessCount: number;
    matchedCount: number;
    mismatchCount: number;
    notes?: string;
  },
  now = new Date(),
) {
  assertCan(actor.role, "reports.view");
  const cleanNotes = (input.notes ?? "").trim().slice(0, 500);
  return db.$transaction(async (tx) => {
    const before = await tx.reconciliationRun.findUnique({ where: { date: input.date } });
    const row = await tx.reconciliationRun.upsert({
      where: { date: input.date },
      create: {
        date: input.date,
        gatewayTotalCount: input.gatewayTotalCount,
        orderPaidCount: input.orderPaidCount,
        supplierSuccessCount: input.supplierSuccessCount,
        matchedCount: input.matchedCount,
        mismatchCount: input.mismatchCount,
        notes: cleanNotes,
        reviewedById: actor.id,
        reviewedAt: now,
      },
      update: {
        gatewayTotalCount: input.gatewayTotalCount,
        orderPaidCount: input.orderPaidCount,
        supplierSuccessCount: input.supplierSuccessCount,
        matchedCount: input.matchedCount,
        mismatchCount: input.mismatchCount,
        notes: cleanNotes,
        reviewedById: actor.id,
        reviewedAt: now,
      },
    });
    await writeAudit(tx, actor, {
      action: "reconcile_review",
      entity: "ReconciliationRun",
      entityId: row.id,
      before,
      after: row,
      reason: cleanNotes || input.date,
    });
    return row;
  });
}
