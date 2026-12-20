import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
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
      {data.rows.length === 0 ? (
        <p className="text-[13px] text-fog">{t("cms.reports.empty")}</p>
      ) : (
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-steel text-fog">
            <tr>
              <th className="py-2 pr-3 font-medium">Supplier</th>
              <th className="py-2 pr-3 font-medium">{t("cms.dashboard.colStatus")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colBalance")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colAttempts")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colSuccess")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colFailed")}</th>
              <th className="py-2 text-right font-medium">{t("cms.reports.colCost")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel">
            {data.rows.map((r) => (
              <tr key={r.id} className="hover:bg-graphite">
                <td className="py-2.5 pr-3">
                  <span className="font-semibold">{r.name}</span>{" "}
                  <span className="font-mono text-[12px] text-fog">{r.code}</span>
                </td>
                <td className="py-2.5 pr-3">
                  <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />
                </td>
                <td className="num py-2.5 pr-3 text-right">{formatMoney(r.balance, locale)}</td>
                <td className="num py-2.5 pr-3 text-right">
                  {formatInteger(r.totalAttempts, locale)}
                </td>
                <td className="num py-2.5 pr-3 text-right text-volt">
                  {formatInteger(r.successCount, locale)}
                </td>
                <td className="num py-2.5 pr-3 text-right text-peach">
                  {formatInteger(r.failedCount, locale)}
                </td>
                <td className="num py-2.5 text-right font-semibold">
                  {formatMoney(r.totalCost, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ReportShell>
  );
}
