import { codeLabel, securityTarget } from "@/i18n/codes";
import { isLocale, type Locale } from "@/i18n/config";
import { fieldLabel, type FieldKey } from "@/i18n/fields";
import { toCsv } from "@/lib/cms-url";
import { writeAudit, type Actor } from "@/server/audit";
import { listCategories } from "@/server/catalog/categories";
import type { ListResult } from "@/server/catalog/common";
import { listGames } from "@/server/catalog/games";
import { listSkus, priceOf, primaryCost } from "@/server/catalog/skus";
import { listAudit } from "@/server/audit-log";
import { listBlacklistEntries } from "@/server/cms/blacklist";
import { listCmsPages, listFaqs } from "@/server/cms/content";
import { listCmsCustomers } from "@/server/cms/customers";
import { listCmsOrders } from "@/server/cms/orders";
import { listCmsPaymentMethods } from "@/server/cms/payment-methods";
import { listAnnouncements, listFlashSales, listPromoCodes } from "@/server/cms/promos";
import { runDailyReconciliation } from "@/server/cms/reconciliation";
import {
  getManualReport,
  getMethodReport,
  getProfitReport,
  getSalesReport,
  getSupplierReport,
} from "@/server/cms/reports";
import { listOrderTrail, listSecurityEvents } from "@/server/cms/security";
import { listCmsSuppliers } from "@/server/cms/suppliers";
import { currentActor } from "@/server/cms-auth";
import { db } from "@/server/db";
import { ForbiddenError } from "@/server/policy";
import { listCmsReviews } from "@/server/reviews/service";

/**
 * Ekspor CSV ListPage (09 §2.1) — aman formula, BOM UTF-8, maks 5.000 baris.
 * Izin dicek oleh fungsi list (server). Filter dari query string sama dengan ListPage.
 */
type Cell = string | number | bigint | boolean | null;
type Exporter = {
  columns: FieldKey[];
  fetch: (
    actor: Actor,
    page: number,
    filters: Record<string, string>,
    q?: string,
  ) => Promise<ListResult<unknown>>;
  row: (r: never, locale: Locale) => Cell[];
};

const MAX_PAGES = 100;

const EXPORTERS: Record<string, Exporter> = {
  categories: {
    columns: [
      "category.name",
      "category.slug",
      "category.gameCount",
      "category.sortOrder",
      "category.active",
    ],
    fetch: (actor, page, filters, q) => listCategories(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listCategories>>["rows"][number], locale) => [
      r.nameId,
      r.slug,
      r._count.games,
      r.sortOrder,
      codeLabel("active", r.active ? "yes" : "no", locale),
    ],
  },
  games: {
    columns: [
      "game.name",
      "game.slug",
      "game.publisher",
      "game.categoryId",
      "game.deliveryType",
      "game.skuCount",
      "game.status",
    ],
    fetch: (actor, page, filters, q) => listGames(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listGames>>["rows"][number], locale) => [
      r.nameId,
      r.slug,
      r.publisher,
      r.category.nameId,
      codeLabel("deliveryType", r.deliveryType, locale),
      r._count.skus,
      codeLabel("publishStatus", r.status, locale),
    ],
  },
  skus: {
    columns: [
      "sku.code",
      "sku.name",
      "sku.gameId",
      "sku.costPrice",
      "sku.pricePublic",
      "sku.pricingMode",
      "sku.active",
    ],
    fetch: (actor, page, filters, q) => listSkus(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listSkus>>["rows"][number], locale) => [
      r.code,
      r.nameId,
      r.game.nameId,
      primaryCost(r),
      priceOf(r, "COMMON"),
      codeLabel("pricingMode", r.pricingMode, locale),
      codeLabel("active", r.active ? "yes" : "no", locale),
    ],
  },
  paymentMethods: {
    columns: [
      "paymentMethod.code",
      "paymentMethod.name",
      "paymentMethod.group",
      "paymentMethod.gateway",
      "paymentMethod.feeFlat",
      "paymentMethod.feePaidBy",
      "paymentMethod.active",
    ],
    fetch: (actor, page, filters, q) => listCmsPaymentMethods(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listCmsPaymentMethods>>["rows"][number], locale) => [
      r.code,
      r.nameId,
      codeLabel("paymentGroup", r.group, locale),
      r.gateway,
      r.feeFlat,
      codeLabel("feePaidBy", r.feePaidBy, locale),
      codeLabel("active", r.active ? "yes" : "no", locale),
    ],
  },
  orders: {
    columns: [
      "order.invoice",
      "order.createdAt",
      "order.product",
      "order.phone",
      "order.method",
      "order.status",
      "order.total",
    ],
    fetch: (actor, page, filters, q) =>
      listCmsOrders(actor, { page, filters, q }, { needsActionOnly: filters.needsAction === "1" }),
    row: (r: Awaited<ReturnType<typeof listCmsOrders>>["rows"][number], locale) => [
      r.invoice,
      r.createdAt.toISOString(),
      r.lines[0] ? `${r.lines[0].gameNameId} · ${r.lines[0].skuNameId}` : "",
      r.phone,
      r.payments[0]?.method.nameId ?? r.payments[0]?.methodCode ?? "",
      codeLabel("orderStatus", r.status, locale),
      r.total,
    ],
  },
  suppliers: {
    columns: [
      "supplier.code",
      "supplier.name",
      "supplier.adapter",
      "supplier.balance",
      "supplier.lowBalanceThreshold",
      "supplier.active",
    ],
    fetch: (actor, page, filters, q) => listCmsSuppliers(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listCmsSuppliers>>["rows"][number], locale) => [
      r.code,
      r.name,
      r.adapter,
      r.balance,
      r.lowBalanceThreshold,
      codeLabel("active", r.active ? "yes" : "no", locale),
    ],
  },
  customers: {
    columns: [
      "customer.name",
      "customer.email",
      "customer.phone",
      "customer.tier",
      "customer.balance",
      "customer.points",
      "customer.orders",
    ],
    fetch: (actor, page, filters, q) => listCmsCustomers(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listCmsCustomers>>["rows"][number], locale) => [
      r.name,
      r.email,
      r.phone,
      codeLabel("priceTier", r.tier, locale),
      r.balance,
      r.pointBalance,
      r.orderCount,
    ],
  },
  promos: {
    columns: [
      "promoCode.code",
      "promoCode.type",
      "promoCode.value",
      "promoCode.quotaUsed",
      "promoCode.quotaTotal",
      "promoCode.active",
    ],
    fetch: (actor, page, filters, q) => listPromoCodes(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listPromoCodes>>["rows"][number], locale) => [
      r.code,
      codeLabel("promoType", r.type, locale),
      r.value,
      r.quotaUsed,
      r.quotaTotal,
      codeLabel("active", r.active ? "yes" : "no", locale),
    ],
  },
  flashSales: {
    columns: [
      "flashSale.title",
      "flashSale.skuId",
      "flashSale.price",
      "flashSale.sold",
      "flashSale.quota",
      "flashSale.active",
    ],
    fetch: (actor, page, filters, q) => listFlashSales(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listFlashSales>>["rows"][number], locale) => [
      r.title,
      r.sku.nameId,
      r.price,
      r.sold,
      r.quota,
      codeLabel("active", r.active ? "yes" : "no", locale),
    ],
  },
  announcements: {
    columns: ["announcement.text", "announcement.tone", "announcement.active"],
    fetch: (actor, page, filters, q) => listAnnouncements(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listAnnouncements>>["rows"][number], locale) => [
      r.textId,
      r.tone,
      codeLabel("active", r.active ? "yes" : "no", locale),
    ],
  },
  pages: {
    columns: ["cmsPage.slug", "cmsPage.title", "cmsPage.status"],
    fetch: (actor, page, filters, q) => listCmsPages(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listCmsPages>>["rows"][number], locale) => [
      r.slug,
      r.titleId,
      codeLabel("publishStatus", r.status, locale),
    ],
  },
  faqs: {
    columns: ["faq.category", "faq.question", "faq.active"],
    fetch: (actor, page, filters, q) => listFaqs(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listFaqs>>["rows"][number], locale) => [
      r.category,
      r.questionId,
      codeLabel("active", r.active ? "yes" : "no", locale),
    ],
  },
  reviews: {
    columns: [
      "review.orderInvoice",
      "review.game",
      "review.authorMask",
      "review.rating",
      "review.comment",
      "review.hidden",
    ],
    fetch: (actor, page, filters, q) => listCmsReviews(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listCmsReviews>>["rows"][number], locale) => [
      r.order.invoice,
      r.game.nameId,
      r.authorMask,
      r.rating,
      r.comment,
      codeLabel("reviewHidden", r.hidden ? "yes" : "no", locale),
    ],
  },
  blacklist: {
    columns: [
      "blacklist.kind",
      "blacklist.value",
      "blacklist.reason",
      "blacklist.active",
      "audit.createdAt",
    ],
    fetch: (actor, page, filters, q) => listBlacklistEntries(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listBlacklistEntries>>["rows"][number], locale) => [
      codeLabel("blacklistKind", r.kind, locale),
      r.value,
      r.reason,
      codeLabel("active", r.active ? "yes" : "no", locale),
      r.createdAt.toISOString(),
    ],
  },
  audit: {
    columns: [
      "audit.createdAt",
      "audit.actorName",
      "audit.action",
      "audit.entity",
      "audit.entityId",
      "audit.reason",
    ],
    fetch: (actor, page, filters, q) => listAudit(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listAudit>>["rows"][number], locale) => [
      r.createdAt.toISOString(),
      r.actorName,
      codeLabel("auditAction", r.action, locale),
      codeLabel("auditEntity", r.entity, locale),
      r.entityId,
      r.reason,
    ],
  },
  "security-events": {
    columns: [
      "security.lastSeen",
      "security.type",
      "security.severity",
      "security.ip",
      "security.path",
      "security.count",
      "security.detail",
    ],
    fetch: (actor, page, filters, q) => listSecurityEvents(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listSecurityEvents>>["rows"][number], locale) => [
      r.lastSeen.toISOString(),
      codeLabel("securityType", r.type, locale),
      codeLabel("severity", r.severity, locale),
      r.ip,
      securityTarget(r.path, locale),
      r.count,
      r.detail,
    ],
  },
  "order-trail": {
    columns: [
      "trail.createdAt",
      "trail.invoice",
      "trail.type",
      "trail.status",
      "trail.actor",
      "trail.total",
      "trail.seal",
    ],
    fetch: (actor, page, filters, q) => listOrderTrail(actor, { page, filters, q }),
    row: (r: Awaited<ReturnType<typeof listOrderTrail>>["rows"][number], locale) => [
      r.createdAt.toISOString(),
      r.order.invoice,
      codeLabel("orderEvent", r.type, locale),
      codeLabel("orderStatus", r.toStatus, locale),
      r.actorName || codeLabel("trailActor", r.actorKind, locale),
      r.order.total,
      codeLabel("sealState", r.seal, locale),
    ],
  },
};

/**
 * Unduhan berisi data pelanggan atau keuangan dicatat di log audit (D-072): siapa, kapan, saringan
 * apa, berapa baris. Kata kunci pencarian tidak dicatat karena bisa berisi nomor HP/email.
 */
const AUDITED: Record<string, string> = {
  orders: "Order",
  customers: "User",
  blacklist: "BlacklistEntry",
  "security-events": "SecurityEvent",
  "order-trail": "OrderEvent",
  audit: "AuditLog",
  reconciliation: "ReconciliationRun",
  "report-sales": "Report",
  "report-profit": "Report",
  "report-methods": "Report",
  "report-suppliers": "Report",
  "report-manual": "Report",
};

async function csvResponse(
  actor: Actor,
  resource: string,
  url: URL,
  headers: string[],
  rows: Cell[][],
): Promise<Response> {
  const entity = AUDITED[resource];
  if (entity) {
    const { q, locale: _locale, ...filters } = Object.fromEntries(url.searchParams);
    await db.$transaction((tx) =>
      writeAudit(tx, actor, {
        action: "export",
        entity,
        entityId: "",
        after: { file: resource, rows: rows.length, searched: Boolean(q), filters },
      }),
    );
  }
  const date = new Date().toISOString().slice(0, 10);
  return new Response(toCsv(headers, rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${resource}-${date}.csv"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

type DirectExporter = (
  actor: Actor,
  url: URL,
  locale: Locale,
) => Promise<{ headers: string[]; rows: Cell[][] }>;

const DIRECT_EXPORTERS: Record<string, DirectExporter> = {
  "report-sales": async (actor, url) => {
    const data = await getSalesReport(actor, {
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
    return {
      headers: [
        "Date",
        "Orders",
        "Success",
        "Subtotal",
        "PromoDiscount",
        "PointsDiscount",
        "Fee",
        "Revenue",
      ],
      rows: data.rows.map((r) => [
        r.date,
        r.orderCount,
        r.successCount,
        r.subtotal,
        r.promoDiscount,
        r.pointsDiscount,
        r.fee,
        r.revenue,
      ]),
    };
  },
  "report-profit": async (actor, url) => {
    const data = await getProfitReport(actor, {
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
    return {
      headers: ["SKUCode", "Game", "SKU", "SoldQty", "Revenue", "Cost", "Profit", "MarginPct"],
      rows: data.rows.map((r) => [
        r.skuCode,
        r.gameName,
        r.skuName,
        r.soldQty,
        r.revenue,
        r.cost,
        r.profit,
        (r.marginBp / 100).toFixed(2),
      ]),
    };
  },
  "report-methods": async (actor, url, locale) => {
    const data = await getMethodReport(actor, {
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
    return {
      headers: ["MethodCode", "Method", "Group", "TxCount", "PaidCount", "Fee", "PaidAmount"],
      rows: data.rows.map((r) => [
        r.methodCode,
        r.methodName,
        codeLabel("paymentGroup", r.group, locale),
        r.txCount,
        r.paidCount,
        r.feeAmount,
        r.paidAmount,
      ]),
    };
  },
  "report-suppliers": async (actor, url) => {
    const data = await getSupplierReport(actor, {
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
    return {
      headers: ["Code", "Name", "Active", "Balance", "Attempts", "Success", "Failed", "TotalCost"],
      rows: data.rows.map((r) => [
        r.code,
        r.name,
        r.active,
        r.balance,
        r.totalAttempts,
        r.successCount,
        r.failedCount,
        r.totalCost,
      ]),
    };
  },
  "report-manual": async (actor, url, locale) => {
    const data = await getManualReport(actor, {
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
    return {
      headers: ["Invoice", "Game", "SKU", "Assignee", "Status", "OnTime", "DurationMinutes"],
      rows: data.rows.map((r) => [
        r.invoice,
        r.gameName,
        r.skuName,
        r.assignee,
        codeLabel("manualStatus", r.status, locale),
        r.onTime,
        r.durationMin ?? "",
      ]),
    };
  },
  reconciliation: async (actor, url, locale) => {
    const data = await runDailyReconciliation(actor, {
      date: url.searchParams.get("date") ?? undefined,
    });
    return {
      headers: [
        "Category",
        "GatewayRef",
        "GatewayStatus",
        "GatewayAmount",
        "Invoice",
        "OrderStatus",
        "OrderTotal",
        "SupplierRef",
        "SupplierStatus",
      ],
      rows: data.rows.map((r) => [
        codeLabel("reconCategory", r.category, locale),
        r.gatewayRef,
        r.gatewayStatus,
        r.gatewayAmount ?? "",
        r.invoice,
        r.orderStatus,
        r.orderTotal ?? "",
        r.supplierRef,
        r.supplierStatus,
      ]),
    };
  },
};

export async function GET(request: Request, ctx: { params: Promise<{ resource: string }> }) {
  const { resource } = await ctx.params;
  const exporter = EXPORTERS[resource];
  const direct = DIRECT_EXPORTERS[resource];
  if (!exporter && !direct) return new Response("Not found", { status: 404 });
  const actor = await currentActor();
  if (!actor) return new Response("Unauthorized", { status: 401 });

  const url = new URL(request.url);
  const localeParam = url.searchParams.get("locale");
  const locale: Locale = isLocale(localeParam) ? localeParam : "id";

  if (direct) {
    try {
      const result = await direct(actor, url, locale);
      return await csvResponse(actor, resource, url, result.headers, result.rows);
    } catch (error) {
      if (error instanceof ForbiddenError) return new Response("Forbidden", { status: 403 });
      throw error;
    }
  }

  const filters: Record<string, string> = {};
  for (const [k, v] of url.searchParams) if (k.startsWith("f_")) filters[k.slice(2)] = v;
  const q = url.searchParams.get("q") ?? undefined;

  const rows: Cell[][] = [];
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const result = await exporter!.fetch(actor, page, filters, q);
      for (const r of result.rows) rows.push(exporter!.row(r as never, locale));
      if (page >= result.pageCount) break;
    }
  } catch (error) {
    if (error instanceof ForbiddenError) return new Response("Forbidden", { status: 403 });
    throw error;
  }

  return csvResponse(
    actor,
    resource,
    url,
    exporter!.columns.map((c) => fieldLabel(c, locale)),
    rows,
  );
}
