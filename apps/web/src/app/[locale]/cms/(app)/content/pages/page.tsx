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
import { actorWith } from "@/server/cms-auth";
import { listCmsPages } from "@/server/cms/content";

const BASE = "/cms/content/pages";

export default async function CmsPagesListPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "content.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listCmsPages(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.contentPages")}
      intro={t("cms.intro.contentPages")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      exportHref={`/api/cms/export/pages?locale=${locale}`}
      newHref={localePath(locale, `${BASE}/new`)}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.titleId}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        { key: "status", field: "cmsPage.status", options: codeOptions("publishStatus", locale) },
      ]}
      columns={[
        {
          field: "cmsPage.slug",
          cell: (r) => <span className="font-mono text-fog">/page/{r.slug}</span>,
        },
        { field: "cmsPage.title", cell: (r) => <span className="font-semibold">{r.titleId}</span> },
        {
          field: "cmsPage.sortOrder",
          align: "right",
          cell: (r) => formatInteger(r.sortOrder, locale),
        },
        {
          field: "cmsPage.status",
          cell: (r) => <CodeLabel domain="publishStatus" code={r.status} locale={locale} />,
        },
      ]}
    />
  );
}
