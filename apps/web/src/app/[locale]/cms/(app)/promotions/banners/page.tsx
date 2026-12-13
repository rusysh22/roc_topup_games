import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatDateTimeWib, formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { listBanners } from "@/server/catalog/banners";
import { actorWith } from "@/server/cms-auth";

const BASE = "/cms/promotions/banners";

export default async function BannersPage({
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
  const result = await listBanners(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.banners")}
      intro={t("cms.intro.banners")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      newHref={localePath(locale, `${BASE}/new`)}
      rowKey={(r) => r.id}
      rowLabel={(r) => `${r.titleId}${r.accentId}${r.afterId}`}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        { key: "status", field: "banner.status", options: codeOptions("publishStatus", locale) },
      ]}
      columns={[
        {
          field: "banner.title",
          cell: (r) => (
            <>
              {r.titleId}
              <em className="text-volt not-italic">{r.accentId}</em>
              {r.afterId}
            </>
          ),
        },
        {
          field: "banner.href",
          cell: (r) => <span className="font-mono text-[13px] text-fog">{r.href}</span>,
        },
        {
          field: "banner.startsAt",
          cell: (r) => (r.startsAt ? formatDateTimeWib(r.startsAt) : "—"),
        },
        { field: "banner.endsAt", cell: (r) => (r.endsAt ? formatDateTimeWib(r.endsAt) : "—") },
        {
          field: "banner.sortOrder",
          align: "right",
          cell: (r) => formatInteger(r.sortOrder, locale),
        },
        {
          field: "banner.status",
          cell: (r) => <CodeLabel domain="publishStatus" code={r.status} locale={locale} />,
        },
      ]}
    />
  );
}
