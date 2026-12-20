import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { ReportShell } from "@/components/cms/report-shell";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatInteger, formatMoney } from "@/lib/format";
import { actorWith } from "@/server/cms-auth";
import { getSalesReport } from "@/server/cms/reports";

export const dynamic = "force-dynamic";

export default async function SalesReportPage({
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
  const data = await getSalesReport(actor, { from, to });
  const t = createTranslator(locale);

  return (
    <ReportShell
      locale={locale}
      activeTab="sales"
      from={data.range.fromStr}
      to={data.range.toStr}
      exportResource="report-sales"
      summary={[
        {
          label: t("cms.reports.totalOrders"),
          value: formatInteger(data.totals.totalOrders, locale),
        },
        {
          label: t("cms.reports.totalSuccess"),
          value: formatInteger(data.totals.totalSuccess, locale),
          tone: "volt",
        },
        {
          label: t("cms.reports.totalRevenue"),
          value: formatMoney(data.totals.totalRevenue, locale),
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
              <th className="py-2 pr-3 font-medium">{t("cms.reports.colDate")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colOrders")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colSuccess")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colSubtotal")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colPromo")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colFee")}</th>
              <th className="py-2 text-right font-medium">{t("cms.reports.colRevenue")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel">
            {data.rows.map((r) => (
              <tr key={r.date} className="hover:bg-graphite">
                <td className="py-2.5 pr-3 font-mono">{r.date}</td>
                <td className="num py-2.5 pr-3 text-right">
                  {formatInteger(r.orderCount, locale)}
                </td>
                <td className="num py-2.5 pr-3 text-right text-volt">
                  {formatInteger(r.successCount, locale)}
                </td>
                <td className="num py-2.5 pr-3 text-right">{formatMoney(r.subtotal, locale)}</td>
                <td className="num py-2.5 pr-3 text-right text-fog">
                  {formatMoney(r.promoDiscount + r.pointsDiscount, locale)}
                </td>
                <td className="num py-2.5 pr-3 text-right text-fog">
                  {formatMoney(r.fee, locale)}
                </td>
                <td className="num py-2.5 text-right font-semibold">
                  {formatMoney(r.revenue, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ReportShell>
  );
}
