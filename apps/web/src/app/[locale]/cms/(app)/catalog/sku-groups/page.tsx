import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { listSkuGroups } from "@/server/catalog/sku-groups";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";

const BASE = "/cms/catalog/sku-groups";

export default async function SkuGroupsPage({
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
    listSkuGroups(actor, lp),
    db.game.findMany({ select: { id: true, nameId: true }, orderBy: { nameId: "asc" } }),
  ]);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.skuGroups")}
      intro={t("cms.intro.skuGroups")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      newHref={localePath(locale, `${BASE}/new`)}
      rowKey={(r) => r.id}
      rowLabel={(r) => `${r.game.nameId} — ${r.nameId}`}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        {
          key: "game",
          field: "skuGroup.gameId",
          options: games.map((g) => ({ value: g.id, label: g.nameId })),
        },
      ]}
      groupBy={[
        {
          key: "game",
          field: "skuGroup.gameId",
          get: (r) => ({ key: r.gameId, label: r.game.nameId }),
        },
      ]}
      columns={[
        { field: "skuGroup.name", cell: (r) => r.nameId },
        { field: "skuGroup.gameId", cell: (r) => r.game.nameId },
        {
          field: "skuGroup.skuCount",
          align: "right",
          cell: (r) => formatInteger(r._count.skus, locale),
          aggregate: (rows) =>
            formatInteger(
              rows.reduce((s, r) => s + r._count.skus, 0),
              locale,
            ),
        },
        {
          field: "skuGroup.sortOrder",
          align: "right",
          cell: (r) => formatInteger(r.sortOrder, locale),
        },
      ]}
    />
  );
}
