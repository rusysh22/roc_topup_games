import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listCmsPointBalances } from "@/server/cms/customers";

const BASE = "/cms/customers/points";

/** Poin pengguna: dapat / pakai / kedaluwarsa / sisa (feedback klien, OI-18). */
export default async function CmsPointsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "orders.view");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listCmsPointBalances(actor, lp);
  const num = (n: number) => <span className="num">{formatInteger(n, locale)}</span>;

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.pointsList")}
      intro={t("cms.intro.pointsList")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.name || r.email}
      rowHref={(r) => localePath(locale, `/cms/customers/${r.id}`)}
      columns={[
        {
          field: "customer.name",
          cell: (r) => <span className="font-medium">{r.name || "–"}</span>,
        },
        {
          field: "customer.email",
          cell: (r) => <span className="font-mono text-[13px] text-fog">{r.email}</span>,
        },
        {
          field: "customer.tier",
          cell: (r) => <CodeLabel domain="priceTier" code={r.tier} locale={locale} />,
        },
        { field: "points.earned", align: "right", cell: (r) => num(r.earned) },
        { field: "points.used", align: "right", cell: (r) => num(r.used) },
        { field: "points.expired", align: "right", cell: (r) => num(r.expired) },
        {
          field: "points.remaining",
          align: "right",
          cell: (r) => (
            <span className="num font-semibold text-volt">
              {formatInteger(r.pointBalance, locale)}
            </span>
          ),
        },
      ]}
    />
  );
}
