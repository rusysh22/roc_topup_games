import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getCmsOrder } from "@/server/cms/orders";
import { db } from "@/server/db";
import { can } from "@/server/policy";
import { getStoreSettings } from "@/server/settings";
import { mediaUrl } from "@/server/storage";

import {
  markOrderManualSuccessAction,
  refundOrderBalanceAction,
  refundOrderManualAction,
  releaseOrderHoldAction,
  retryOrderAction,
  switchSupplierAction,
} from "./actions";
import { OrderDetail } from "./order-detail";

const BASE = "/cms/orders";

function formatAccount(json: unknown): string {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return "";
  return Object.values(json)
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .join(" / ");
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "orders.view");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getCmsOrder(actor, id);
  if (!row) notFound();

  const [ids, history, settings, refund] = await Promise.all([
    db.order.findMany({
      select: { id: true },
      orderBy: [{ createdAt: "desc" }],
      take: 200,
    }),
    recordHistory(actor, "Order", id),
    getStoreSettings(),
    db.refundRequest.findUnique({ where: { orderId: id }, select: { id: true, status: true } }),
  ]);

  const primaryLine = row.lines[0];
  const fulfillments = (primaryLine?.fulfillments ?? []).map((f) => ({
    id: f.id,
    attempt: f.attempt,
    attemptRef: f.attemptRef,
    supplierCode: f.supplier?.code ?? f.supplierCode ?? "-",
    supplierName: f.supplier?.name ?? "-",
    supplierRef: f.supplierRef,
    status: f.status,
    errorKind: f.errorKind,
    lastError: f.lastError,
    serial: f.serial,
    nextRetryAt: f.nextRetryAt?.toISOString() ?? null,
    finishedAt: f.finishedAt?.toISOString() ?? null,
    createdAt: f.createdAt.toISOString(),
  }));

  const manualTask = primaryLine?.manualTask
    ? {
        id: primaryLine.manualTask.id,
        status: primaryLine.manualTask.status,
        slaDueAt: primaryLine.manualTask.slaDueAt.toISOString(),
        notes: primaryLine.manualTask.notes,
        proofKey: primaryLine.manualTask.proofKey,
        proofUrl: primaryLine.manualTask.proofKey
          ? (mediaUrl(primaryLine.manualTask.proofKey) ?? null)
          : null,
        assigneeName: primaryLine.manualTask.assignee?.name ?? "",
        completedAt: primaryLine.manualTask.completedAt?.toISOString() ?? null,
      }
    : null;

  const availableSuppliers = (primaryLine?.sku.suppliers ?? []).map((s) => ({
    id: s.supplier.id,
    code: s.supplier.code,
    name: s.supplier.name,
    priority: s.priority,
    costPrice: s.costPrice.toString(),
  }));

  return (
    <OrderDetail
      locale={locale}
      backHref={localePath(locale, BASE)}
      pager={neighbors(
        ids.map((r) => r.id),
        id,
        locale,
        BASE,
      )}
      canRetry={can(actor.role, "orders.retry")}
      canMarkSuccess={can(actor.role, "orders.markSuccess")}
      canRefundBalance={can(actor.role, "orders.refundBalance")}
      canRefundManual={can(actor.role, "orders.refundManual")}
      csRefundThreshold={actor.role === "CS" ? settings.csRefundThreshold.toString() : null}
      onRetry={retryOrderAction.bind(null, id, locale)}
      onReleaseHold={releaseOrderHoldAction.bind(null, id, locale)}
      onSwitchSupplier={switchSupplierAction.bind(null, id, locale)}
      onMarkSuccess={markOrderManualSuccessAction.bind(null, id, locale)}
      onRefundBalance={refundOrderBalanceAction.bind(null, id, locale)}
      onRefundManual={refundOrderManualAction.bind(null, id, locale)}
      history={<RecordHistory locale={locale} rows={history} />}
      order={{
        id: row.id,
        userId: row.userId,
        invoice: row.invoice,
        status: row.status,
        phone: row.phone,
        email: row.email,
        subtotal: row.subtotal.toString(),
        fee: row.fee.toString(),
        promoDiscount: row.promoDiscount.toString(),
        total: row.total.toString(),
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
        paidAt: row.paidAt?.toISOString() ?? null,
        completedAt: row.completedAt?.toISOString() ?? null,
        lines: row.lines.map((l) => ({
          id: l.id,
          gameName: locale === "en" && l.gameNameEn ? l.gameNameEn : l.gameNameId,
          skuName: locale === "en" && l.skuNameEn ? l.skuNameEn : l.skuNameId,
          skuCode: l.sku.code,
          deliveryType: l.sku.deliveryType,
          qty: l.qty,
          unitPrice: l.unitPrice.toString(),
          accountSummary:
            formatAccount(l.accountData) ||
            (l.game.loginViaWhatsapp ? createTranslator(locale)("cms.customer.gameLoginNote") : ""),
          nickname: l.nickname,
        })),
        payments: row.payments.map((p) => ({
          id: p.id,
          methodName: locale === "en" && p.method.nameEn ? p.method.nameEn : p.method.nameId,
          methodCode: p.methodCode,
          gateway: p.gateway,
          gatewayRef: p.gatewayRef ?? "",
          paidAmount: p.paidAmount?.toString() ?? null,
          amount: p.amount.toString(),
          status: p.status,
          createdAt: p.createdAt.toISOString(),
        })),
        events: row.events.map((ev) => ({
          id: ev.id,
          type: ev.type,
          fromStatus: ev.fromStatus,
          toStatus: ev.toStatus,
          actor: ev.actor,
          createdAt: ev.createdAt.toISOString(),
        })),
        fulfillments,
        manualTask,
        refund,
        availableSuppliers,
      }}
    />
  );
}
