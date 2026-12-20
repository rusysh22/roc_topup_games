import Link from "next/link";
import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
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
      {data.rows.length === 0 ? (
        <p className="text-[13px] text-fog">{t("cms.reports.empty")}</p>
      ) : (
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-steel text-fog">
            <tr>
              <th className="py-2 pr-3 font-medium">Invoice</th>
              <th className="py-2 pr-3 font-medium">{t("cms.dashboard.colProduct")}</th>
              <th className="py-2 pr-3 font-medium">{t("cms.reports.colAssignee")}</th>
              <th className="py-2 pr-3 font-medium">{t("cms.dashboard.colStatus")}</th>
              <th className="py-2 pr-3 font-medium">{t("cms.reports.colSla")}</th>
              <th className="py-2 text-right font-medium">{t("cms.reports.colDuration")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel">
            {data.rows.map((r) => (
              <tr key={r.id} className="hover:bg-graphite">
                <td className="py-2.5 pr-3 font-mono">
                  <Link
                    href={localePath(locale, `/cms/orders/${r.orderId}`)}
                    className="text-volt hover:underline"
                  >
                    {r.invoice}
                  </Link>
                </td>
                <td className="py-2.5 pr-3">
                  {r.gameName} · <span className="text-fog">{r.skuName}</span>
                </td>
                <td className="py-2.5 pr-3">{r.assignee}</td>
                <td className="py-2.5 pr-3">
                  <CodeLabel domain="manualStatus" code={r.status} locale={locale} />
                </td>
                <td className="py-2.5 pr-3">
                  <span className={r.onTime ? "text-volt" : "text-peach"}>
                    {r.onTime ? t("cms.reports.slaOnTime") : t("cms.reports.slaOverdue")}
                  </span>
                </td>
                <td className="num py-2.5 text-right">
                  {r.durationMin !== null ? `${r.durationMin} m` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ReportShell>
  );
}
