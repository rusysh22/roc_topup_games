import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { DataTable } from "@/components/cms/data-table";
import { Forbidden } from "@/components/cms/forbidden";
import { ReportShell } from "@/components/cms/report-shell";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatInteger, formatMoney } from "@/lib/format";
import { actorWith } from "@/server/cms-auth";
import { getSupplierReport } from "@/server/cms/reports";

export const dynamic = "force-dynamic";

export default async function SuppliersReportPage({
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
  const data = await getSupplierReport(actor, { from, to });
  const t = createTranslator(locale);

  const totalSuccess = data.rows.reduce((acc, r) => acc + r.successCount, 0);
  const totalFailed = data.rows.reduce((acc, r) => acc + r.failedCount, 0);
  const totalCost = data.rows.reduce((acc, r) => acc + r.totalCost, 0n);

  return (
    <ReportShell
      locale={locale}
      activeTab="suppliers"
      from={data.range.fromStr}
      to={data.range.toStr}
      exportResource="report-suppliers"
      summary={[
        {
          label: t("cms.reports.totalSuccess"),
          value: formatInteger(totalSuccess, locale),
          tone: "volt",
        },
        {
          label: t("cms.reports.colFailed"),
          value: formatInteger(totalFailed, locale),
          tone: totalFailed > 0 ? "peach" : "bone",
        },
        { label: t("cms.reports.totalCost"), value: formatMoney(totalCost, locale) },
      ]}
    >
      <DataTable
        label={t("cms.items.reportsSuppliers")}
        rows={data.rows}
        rowKey={(r) => r.id}
        empty={t("cms.reports.empty")}
        columns={[
          {
            key: "supplier",
            label: t("cms.order.supplier"),
            cell: (r) => (
              <>
                <span className="font-semibold">{r.name}</span>{" "}
                <span className="font-mono text-[12px] text-fog">{r.code}</span>
              </>
            ),
          },
          {
            key: "status",
            label: t("cms.dashboard.colStatus"),
            cell: (r) => (
              <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />
            ),
          },
          {
            key: "balance",
            label: t("cms.reports.colBalance"),
            align: "right",
            cell: (r) => formatMoney(r.balance, locale),
          },
          {
            key: "attempts",
            label: t("cms.reports.colAttempts"),
            align: "right",
            cell: (r) => formatInteger(r.totalAttempts, locale),
          },
          {
            key: "success",
            label: t("cms.reports.colSuccess"),
            align: "right",
            cell: (r) => <span className="text-volt">{formatInteger(r.successCount, locale)}</span>,
          },
          {
            key: "failed",
            label: t("cms.reports.colFailed"),
            align: "right",
            cell: (r) => (
              <span className={r.failedCount > 0 ? "text-peach" : "text-fog"}>
                {formatInteger(r.failedCount, locale)}
              </span>
            ),
          },
          {
            key: "cost",
            label: t("cms.reports.colCost"),
            align: "right",
            cell: (r) => <b className="font-semibold">{formatMoney(r.totalCost, locale)}</b>,
          },
        ]}
      />
    </ReportShell>
  );
}
