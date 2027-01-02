import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { DataTable } from "@/components/cms/data-table";
import { Forbidden } from "@/components/cms/forbidden";
import { ReportShell } from "@/components/cms/report-shell";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatInteger, formatMoney } from "@/lib/format";
import { actorWith } from "@/server/cms-auth";
import { getMethodReport } from "@/server/cms/reports";

export const dynamic = "force-dynamic";

export default async function MethodsReportPage({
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
  const data = await getMethodReport(actor, { from, to });
  const t = createTranslator(locale);

  return (
    <ReportShell
      locale={locale}
      activeTab="methods"
      from={data.range.fromStr}
      to={data.range.toStr}
      exportResource="report-methods"
      summary={[
        {
          label: t("cms.reports.totalPayments"),
          value: formatInteger(data.totals.count, locale),
        },
        {
          label: t("cms.reports.totalPaid"),
          value: formatMoney(data.totals.totalPaid, locale),
          tone: "volt",
        },
      ]}
    >
      <DataTable
        label={t("cms.items.reportsMethods")}
        rows={data.rows}
        rowKey={(r) => r.methodCode}
        empty={t("cms.reports.empty")}
        columns={[
          {
            key: "method",
            label: t("cms.reports.colMethod"),
            cell: (r) => (
              <>
                <span className="font-semibold">{r.methodName}</span>{" "}
                <span className="font-mono text-[12px] text-fog">{r.methodCode}</span>
              </>
            ),
          },
          {
            key: "group",
            label: t("cms.reports.colGroup"),
            cell: (r) => <CodeLabel domain="paymentGroup" code={r.group} locale={locale} />,
          },
          {
            key: "tx",
            label: t("cms.reports.colTxCount"),
            align: "right",
            cell: (r) => formatInteger(r.txCount, locale),
          },
          {
            key: "paid",
            label: t("cms.reports.colPaidCount"),
            align: "right",
            cell: (r) => <span className="text-volt">{formatInteger(r.paidCount, locale)}</span>,
          },
          {
            key: "fee",
            label: t("cms.reports.colFee"),
            align: "right",
            cell: (r) => <span className="text-fog">{formatMoney(r.feeAmount, locale)}</span>,
          },
          {
            key: "amount",
            label: t("cms.reports.colPaidAmount"),
            align: "right",
            cell: (r) => <b className="font-semibold">{formatMoney(r.paidAmount, locale)}</b>,
          },
        ]}
      />
    </ReportShell>
  );
}
