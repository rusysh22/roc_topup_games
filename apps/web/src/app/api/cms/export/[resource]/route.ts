import { codeLabel } from "@/i18n/codes";
import { isLocale, type Locale } from "@/i18n/config";
import { fieldLabel, type FieldKey } from "@/i18n/fields";
import { toCsv } from "@/lib/cms-url";
import type { Actor } from "@/server/audit";
import { listCategories } from "@/server/catalog/categories";
import type { ListResult } from "@/server/catalog/common";
import { listGames } from "@/server/catalog/games";
import { listSkus, priceOf, primaryCost } from "@/server/catalog/skus";
import { listCmsOrders } from "@/server/cms/orders";
import { listCmsPaymentMethods } from "@/server/cms/payment-methods";
import { currentActor } from "@/server/cms-auth";
import { ForbiddenError } from "@/server/policy";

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
      priceOf(r, "PUBLIC"),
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
};

export async function GET(request: Request, ctx: { params: Promise<{ resource: string }> }) {
  const { resource } = await ctx.params;
  const exporter = EXPORTERS[resource];
  if (!exporter) return new Response("Not found", { status: 404 });
  const actor = await currentActor();
  if (!actor) return new Response("Unauthorized", { status: 401 });

  const url = new URL(request.url);
  const localeParam = url.searchParams.get("locale");
  const locale: Locale = isLocale(localeParam) ? localeParam : "id";
  const filters: Record<string, string> = {};
  for (const [k, v] of url.searchParams) if (k.startsWith("f_")) filters[k.slice(2)] = v;
  const q = url.searchParams.get("q") ?? undefined;

  const rows: Cell[][] = [];
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const result = await exporter.fetch(actor, page, filters, q);
      for (const r of result.rows) rows.push(exporter.row(r as never, locale));
      if (page >= result.pageCount) break;
    }
  } catch (error) {
    if (error instanceof ForbiddenError) return new Response("Forbidden", { status: 403 });
    throw error;
  }

  const csv = toCsv(
    exporter.columns.map((c) => fieldLabel(c, locale)),
    rows,
  );
  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${resource}-${date}.csv"`,
      "cache-control": "no-store",
    },
  });
}
