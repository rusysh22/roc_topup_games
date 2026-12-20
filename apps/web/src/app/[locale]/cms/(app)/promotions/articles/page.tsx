import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatDateTimeWib } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listCmsArticles } from "@/server/content/articles";

const BASE = "/cms/promotions/articles";

export default async function CmsArticlesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "promos.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listCmsArticles(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.articles")}
      intro={t("cms.intro.articles")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      newHref={localePath(locale, `${BASE}/new`)}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.titleId}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        { key: "status", field: "article.status", options: codeOptions("publishStatus", locale) },
      ]}
      columns={[
        { field: "article.title", cell: (r) => <span className="font-medium">{r.titleId}</span> },
        {
          field: "article.tag",
          cell: (r) => <span className="text-[13px] text-fog">{r.tag || "—"}</span>,
        },
        { field: "article.gameId", cell: (r) => r.game?.nameId ?? "—" },
        { field: "article.publishedAt", cell: (r) => formatDateTimeWib(r.publishedAt) },
        {
          field: "article.status",
          cell: (r) => <CodeLabel domain="publishStatus" code={r.status} locale={locale} />,
        },
      ]}
    />
  );
}
