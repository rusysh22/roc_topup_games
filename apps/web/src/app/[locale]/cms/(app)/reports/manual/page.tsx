import Link from "next/link";
import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { DataTable } from "@/components/cms/data-table";
import { Forbidden } from "@/components/cms/forbidden";
import { ReportShell } from "@/components/cms/report-shell";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { getManualReport } from "@/server/cms/reports";

export const dynamic = "force-dynamic";

export default async function ManualReportPage({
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
  const data = await getManualReport(actor, { from, to });
  const t = createTranslator(locale);

  return (
    <ReportShell
      locale={locale}
      activeTab="manual"
      from={data.range.fromStr}
      to={data.range.toStr}
      exportResource="report-manual"
      summary={[
        { label: t("cms.reports.manualTotal"), value: formatInteger(data.totals.total, locale) },
        {
          label: t("cms.reports.manualOnTime"),
          value: formatInteger(data.totals.onTimeCount, locale),
          tone: "volt",
        },
        {
          label: t("cms.reports.manualOverdue"),
          value: formatInteger(data.totals.overdueCount, locale),
          tone: data.totals.overdueCount > 0 ? "peach" : "bone",
        },
        {
          label: t("cms.reports.manualAvgMin"),
          value: `${data.totals.avgMinutes} m`,
        },
      ]}
    >
      <DataTable
        label={t("cms.items.reportsManual")}
        rows={data.rows}
        rowKey={(r) => r.id}
        empty={t("cms.reports.empty")}
        columns={[
          {
            key: "invoice",
            label: t("cms.dashboard.colInvoice"),
            cell: (r) => (
              <Link
                href={localePath(locale, `/cms/orders/${r.orderId}`)}
                className="font-mono text-[13px] font-semibold hover:text-volt"
              >
                {r.invoice}
              </Link>
            ),
          },
          {
            key: "product",
            label: t("cms.dashboard.colProduct"),
            wrap: true,
            cell: (r) => (
              <span>
                {r.gameName} · <span className="text-fog">{r.skuName}</span>
              </span>
            ),
          },
          { key: "assignee", label: t("cms.reports.colAssignee"), cell: (r) => r.assignee },
          {
            key: "status",
            label: t("cms.dashboard.colStatus"),
            cell: (r) => <CodeLabel domain="manualStatus" code={r.status} locale={locale} />,
          },
          {
            key: "sla",
            label: t("cms.reports.colSla"),
            cell: (r) => (
              <span className={r.onTime ? "text-volt" : "text-peach"}>
                {r.onTime ? t("cms.reports.slaOnTime") : t("cms.reports.slaOverdue")}
              </span>
            ),
          },
          {
            key: "duration",
            label: t("cms.reports.colDuration"),
            align: "right",
            cell: (r) => (r.durationMin !== null ? `${r.durationMin} m` : "—"),
          },
        ]}
      />
    </ReportShell>
  );
}
