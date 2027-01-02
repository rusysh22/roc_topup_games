import { notFound } from "next/navigation";

import { DataTable } from "@/components/cms/data-table";
import { Forbidden } from "@/components/cms/forbidden";
import { ReportShell } from "@/components/cms/report-shell";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatInteger, formatMoney } from "@/lib/format";
import { actorWith } from "@/server/cms-auth";
import { getProfitReport } from "@/server/cms/reports";

export const dynamic = "force-dynamic";

export default async function ProfitReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "reports.view");
  if (!actor) return <Forbidden locale={locale} />;

  const sp = await searchParams;
  const from = typeof sp.from === "string" ? sp.from : undefined;
  const to = typeof sp.to === "string" ? sp.to : undefined;
  const data = await getProfitReport(actor, { from, to });
  const t = createTranslator(locale);

  return (
    <ReportShell
      locale={locale}
      activeTab="profit"
      from={data.range.fromStr}
      to={data.range.toStr}
      exportResource="report-profit"
      summary={[
        {
          label: t("cms.reports.totalRevenue"),
          value: formatMoney(data.totals.totalRevenue, locale),
        },
        {
          label: t("cms.reports.totalCost"),
          value: formatMoney(data.totals.totalCost, locale),
        },
        {
          label: t("cms.reports.totalProfit"),
          value: formatMoney(data.totals.totalProfit, locale),
          tone: "volt",
        },
      ]}
    >
      <DataTable
        label={t("cms.items.reportsProfit")}
        rows={data.rows}
        rowKey={(r) => r.skuId}
        empty={t("cms.reports.empty")}
        columns={[
          {
            key: "product",
            label: t("cms.dashboard.colProduct"),
            wrap: true,
            cell: (r) => (
              <>
                <span className="font-medium">
                  {r.gameName} · {r.skuName}
                </span>
                <div className="font-mono text-[12px] text-fog">{r.skuCode}</div>
              </>
            ),
          },
          {
            key: "sold",
            label: t("cms.reports.colSold"),
            align: "right",
            cell: (r) => formatInteger(r.soldQty, locale),
          },
          {
            key: "revenue",
            label: t("cms.reports.colRevenue"),
            align: "right",
            cell: (r) => formatMoney(r.revenue, locale),
          },
          {
            key: "cost",
            label: t("cms.reports.colCost"),
            align: "right",
            cell: (r) => <span className="text-fog">{formatMoney(r.cost, locale)}</span>,
          },
          {
            key: "profit",
            label: t("cms.reports.colProfit"),
            align: "right",
            cell: (r) => <b className="font-semibold text-volt">{formatMoney(r.profit, locale)}</b>,
          },
          {
            key: "margin",
            label: t("cms.reports.colMargin"),
            align: "right",
            cell: (r) => `${(r.marginBp / 100).toFixed(1)}%`,
          },
        ]}
      />
    </ReportShell>
  );
}
