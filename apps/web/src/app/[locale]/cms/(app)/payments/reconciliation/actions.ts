"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { INITIAL_FORM_STATE } from "@/components/cms/form-state";
import { actionActor } from "@/server/cms-auth";
import { can } from "@/server/policy";
import {
  markReconciliationReviewed,
  runDailyReconciliation,
  type ReconCategory,
} from "@/server/cms/reconciliation";

export type SerializedReconRow = {
  key: string;
  category: ReconCategory;
  gatewayRef: string;
  gatewayStatus: string;
  gatewayAmount: string | null;
  orderId: string | null;
  invoice: string;
  orderStatus: string;
  orderTotal: string | null;
  supplierRef: string;
  supplierStatus: string;
};

export type SerializedReconResult = {
  date: string;
  summary: {
    gatewayTotalCount: number;
    orderPaidCount: number;
    supplierSuccessCount: number;
    matchedCount: number;
    mismatchCount: number;
  };
  rows: SerializedReconRow[];
  lastRun: {
    reviewedAt: string;
    reviewedByName: string;
    notes: string;
  } | null;
};

function serializeRecon(
  res: Awaited<ReturnType<typeof runDailyReconciliation>>,
): SerializedReconResult {
  return {
    date: res.date,
    summary: res.summary,
    rows: res.rows.map((r) => ({
      ...r,
      gatewayAmount: r.gatewayAmount !== null ? r.gatewayAmount.toString() : null,
      orderTotal: r.orderTotal !== null ? r.orderTotal.toString() : null,
    })),
    lastRun: res.lastRun
      ? {
          reviewedAt: res.lastRun.reviewedAt.toISOString(),
          reviewedByName: res.lastRun.reviewedBy?.name ?? "—",
          notes: res.lastRun.notes,
        }
      : null,
  };
}

export async function previewReconciliationAction(input: {
  date: string;
  gatewayCsv?: string;
}): Promise<{ ok: true; data: SerializedReconResult } | { ok: false; error: string }> {
  const actor = await actionActor();
  if (!actor || !can(actor.role, "reports.view")) return { ok: false, error: "forbidden" };
  const result = await runDailyReconciliation(actor, input);
  return { ok: true, data: serializeRecon(result) };
}

export async function markReconciliationReviewedAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor || !can(actor.role, "reports.view")) {
    return { status: "error", at: Date.now(), errors: { _form: "forbidden" } };
  }

  const date = String(fd.get("date") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { status: "error", at: Date.now(), errors: { date: "date" } };
  }

  const num = (k: string) => Math.max(0, Number.parseInt(String(fd.get(k) ?? "0"), 10) || 0);
  const notes = String(fd.get("notes") ?? "");

  await markReconciliationReviewed(actor, {
    date,
    gatewayTotalCount: num("gatewayTotalCount"),
    orderPaidCount: num("orderPaidCount"),
    supplierSuccessCount: num("supplierSuccessCount"),
    matchedCount: num("matchedCount"),
    mismatchCount: num("mismatchCount"),
    notes,
  });

  revalidatePath("/[locale]/cms/payments/reconciliation", "page");
  revalidatePath("/[locale]/cms/settings/audit", "page");
  return { ...INITIAL_FORM_STATE, status: "saved", at: Date.now() };
}
