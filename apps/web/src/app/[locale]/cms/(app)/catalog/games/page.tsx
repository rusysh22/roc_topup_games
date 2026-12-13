import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { listGames } from "@/server/catalog/games";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";

const BASE = "/cms/catalog/games";

export default async function GamesPage({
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
  const [result, categories] = await Promise.all([
    listGames(actor, lp),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }] }),
  ]);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.games")}
      intro={t("cms.intro.games")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      newHref={localePath(locale, `${BASE}/new`)}
      exportHref={`/api/cms/export/games?locale=${locale}`}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.nameId}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        { key: "status", field: "game.status", options: codeOptions("publishStatus", locale) },
        {
          key: "category",
          field: "game.categoryId",
          options: categories.map((c) => ({ value: c.id, label: c.nameId })),
        },
        {
          key: "delivery",
          field: "game.deliveryType",
          options: codeOptions("deliveryType", locale),
        },
      ]}
      groupBy={[
        {
          key: "category",
          field: "game.categoryId",
          get: (r) => ({ key: r.categoryId, label: r.category.nameId }),
        },
        {
          key: "status",
          field: "game.status",
          get: (r) => ({
            key: r.status,
            label: <CodeLabel domain="publishStatus" code={r.status} locale={locale} />,
          }),
        },
      ]}
      columns={[
        { field: "game.name", cell: (r) => r.nameId },
        {
          field: "game.slug",
          cell: (r) => <span className="font-mono text-[13px] text-fog">{r.slug}</span>,
        },
        { field: "game.categoryId", cell: (r) => r.category.nameId },
        {
          field: "game.deliveryType",
          cell: (r) => <CodeLabel domain="deliveryType" code={r.deliveryType} locale={locale} />,
        },
        {
          field: "game.skuCount",
          align: "right",
          cell: (r) => formatInteger(r._count.skus, locale),
          aggregate: (rows) =>
            formatInteger(
              rows.reduce((s, r) => s + r._count.skus, 0),
              locale,
            ),
        },
        {
          field: "game.status",
          cell: (r) => <CodeLabel domain="publishStatus" code={r.status} locale={locale} />,
        },
      ]}
    />
  );
}
