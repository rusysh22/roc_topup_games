import { notFound } from "next/navigation";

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
      {data.rows.length === 0 ? (
        <p className="text-[13px] text-fog">{t("cms.reports.empty")}</p>
      ) : (
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-steel text-fog">
            <tr>
              <th className="py-2 pr-3 font-medium">SKU</th>
              <th className="py-2 pr-3 font-medium">{t("cms.dashboard.colProduct")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colSold")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colRevenue")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colCost")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colProfit")}</th>
              <th className="py-2 text-right font-medium">{t("cms.reports.colMargin")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel">
            {data.rows.map((r) => (
              <tr key={r.skuId} className="hover:bg-graphite">
                <td className="py-2.5 pr-3 font-mono text-[12px] text-fog">{r.skuCode}</td>
                <td className="py-2.5 pr-3">
                  {r.gameName} · <span className="text-fog">{r.skuName}</span>
                </td>
                <td className="num py-2.5 pr-3 text-right">{formatInteger(r.soldQty, locale)}</td>
                <td className="num py-2.5 pr-3 text-right">{formatMoney(r.revenue, locale)}</td>
                <td className="num py-2.5 pr-3 text-right text-fog">
                  {formatMoney(r.cost, locale)}
                </td>
                <td className="num py-2.5 pr-3 text-right font-semibold text-volt">
                  {formatMoney(r.profit, locale)}
                </td>
                <td className="num py-2.5 text-right">{(r.marginBp / 100).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ReportShell>
  );
}
