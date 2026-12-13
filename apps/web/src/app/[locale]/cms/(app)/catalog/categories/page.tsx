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
import { listCategories } from "@/server/catalog/categories";
import { actorWith } from "@/server/cms-auth";

const BASE = "/cms/catalog/categories";

export default async function CategoriesPage({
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
  const result = await listCategories(actor, lp);
  const base = localePath(locale, BASE);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.categories")}
      intro={t("cms.intro.categories")}
      basePath={base}
      params={lp}
      result={result}
      newHref={localePath(locale, `${BASE}/new`)}
      exportHref={`/api/cms/export/categories?locale=${locale}`}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.nameId}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[{ key: "active", field: "category.active", options: codeOptions("active", locale) }]}
      columns={[
        { field: "category.name", cell: (r) => r.nameId },
        {
          field: "category.slug",
          cell: (r) => <span className="font-mono text-[13px] text-fog">{r.slug}</span>,
        },
        {
          field: "category.gameCount",
          align: "right",
          cell: (r) => formatInteger(r._count.games, locale),
          aggregate: (rows) =>
            formatInteger(
              rows.reduce((s, r) => s + r._count.games, 0),
              locale,
            ),
        },
        {
          field: "category.sortOrder",
          align: "right",
          cell: (r) => formatInteger(r.sortOrder, locale),
        },
        {
          field: "category.active",
          cell: (r) => <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />,
        },
      ]}
    />
  );
}
