import { notFound } from "next/navigation";

import { DataTable } from "@/components/cms/data-table";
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
      <DataTable
        label={t("cms.items.reportsSales")}
        rows={data.rows}
        rowKey={(r) => r.date}
        empty={t("cms.reports.empty")}
        columns={[
          {
            key: "date",
            label: t("cms.reports.colDate"),
            cell: (r) => <span className="num font-semibold">{r.date}</span>,
          },
          {
            key: "orders",
            label: t("cms.reports.colOrders"),
            align: "right",
            cell: (r) => formatInteger(r.orderCount, locale),
          },
          {
            key: "success",
            label: t("cms.reports.colSuccess"),
            align: "right",
            cell: (r) => <span className="text-volt">{formatInteger(r.successCount, locale)}</span>,
          },
          {
            key: "subtotal",
            label: t("cms.reports.colSubtotal"),
            align: "right",
            cell: (r) => formatMoney(r.subtotal, locale),
          },
          {
            key: "promo",
            label: t("cms.reports.colPromo"),
            align: "right",
            cell: (r) => (
              <span className="text-fog">
                {formatMoney(r.promoDiscount + r.pointsDiscount, locale)}
              </span>
            ),
          },
          {
            key: "fee",
            label: t("cms.reports.colFee"),
            align: "right",
            cell: (r) => <span className="text-fog">{formatMoney(r.fee, locale)}</span>,
          },
          {
            key: "revenue",
            label: t("cms.reports.colRevenue"),
            align: "right",
            cell: (r) => <b className="font-semibold">{formatMoney(r.revenue, locale)}</b>,
          },
        ]}
      />
    </ReportShell>
  );
}
