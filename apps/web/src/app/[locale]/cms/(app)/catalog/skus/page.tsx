import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeLabel, codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { listSkus, priceOf, primaryCost } from "@/server/catalog/skus";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";

import { bulkSkuActiveAction } from "./actions";

const BASE = "/cms/catalog/skus";

export default async function SkusPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "catalog.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const [result, games] = await Promise.all([
    listSkus(actor, lp),
    db.game.findMany({ select: { id: true, nameId: true }, orderBy: { nameId: "asc" } }),
  ]);
  const money = (v: bigint | null) => (v === null ? "—" : formatMoney(v, locale));

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.skus")}
      intro={t("cms.intro.skus")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      newHref={localePath(
        locale,
        `${BASE}/new${lp.filters.game ? `?game=${lp.filters.game}` : ""}`,
      )}
      exportHref={`/api/cms/export/skus?locale=${locale}`}
      rowKey={(r) => r.id}
      rowLabel={(r) => `${r.code} ${r.nameId}`}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        {
          key: "game",
          field: "sku.gameId",
          options: games.map((g) => ({ value: g.id, label: g.nameId })),
        },
        { key: "active", field: "sku.active", options: codeOptions("active", locale) },
        { key: "mode", field: "sku.pricingMode", options: codeOptions("pricingMode", locale) },
        {
          key: "lossGuard",
          field: "sku.inactiveReason",
          options: [{ value: "yes", label: codeLabel("inactiveReason", "LOSS_GUARD", locale) }],
        },
      ]}
      groupBy={[
        { key: "game", field: "sku.gameId", get: (r) => ({ key: r.gameId, label: r.game.nameId }) },
      ]}
      bulkActions={[
        {
          id: "activate",
          label: t("cms.bulk.activate"),
          action: bulkSkuActiveAction.bind(null, locale, true),
        },
        {
          id: "deactivate",
          label: t("cms.bulk.deactivate"),
          action: bulkSkuActiveAction.bind(null, locale, false),
          danger: true,
        },
      ]}
      columns={[
        { field: "sku.code", cell: (r) => <span className="font-mono text-[13px]">{r.code}</span> },
        { field: "sku.name", cell: (r) => r.nameId },
        { field: "sku.gameId", cell: (r) => r.game.nameId },
        { field: "sku.costPrice", align: "right", cell: (r) => money(primaryCost(r)) },
        {
          field: "sku.pricePublic",
          align: "right",
          cell: (r) => <span className="font-semibold">{money(priceOf(r, "PUBLIC"))}</span>,
        },
        {
          field: "sku.pricingMode",
          cell: (r) => <CodeLabel domain="pricingMode" code={r.pricingMode} locale={locale} />,
        },
        {
          field: "sku.active",
          cell: (r) => (
            <span className="flex flex-wrap gap-1.5">
              <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />
              {r.inactiveReason ? (
                <CodeLabel domain="inactiveReason" code={r.inactiveReason} locale={locale} />
              ) : null}
            </span>
          ),
        },
      ]}
    />
  );
}
