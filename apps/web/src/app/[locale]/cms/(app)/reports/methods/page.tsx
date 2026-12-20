import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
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
      {data.rows.length === 0 ? (
        <p className="text-[13px] text-fog">{t("cms.reports.empty")}</p>
      ) : (
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-steel text-fog">
            <tr>
              <th className="py-2 pr-3 font-medium">{t("cms.reports.colMethod")}</th>
              <th className="py-2 pr-3 font-medium">{t("cms.reports.colGroup")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colTxCount")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colPaidCount")}</th>
              <th className="py-2 pr-3 text-right font-medium">{t("cms.reports.colFee")}</th>
              <th className="py-2 text-right font-medium">{t("cms.reports.colPaidAmount")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel">
            {data.rows.map((r) => (
              <tr key={r.methodCode} className="hover:bg-graphite">
                <td className="py-2.5 pr-3">
                  <span className="font-semibold">{r.methodName}</span>{" "}
                  <span className="font-mono text-[12px] text-fog">{r.methodCode}</span>
                </td>
                <td className="py-2.5 pr-3">
                  <CodeLabel domain="paymentGroup" code={r.group} locale={locale} />
                </td>
                <td className="num py-2.5 pr-3 text-right">{formatInteger(r.txCount, locale)}</td>
                <td className="num py-2.5 pr-3 text-right text-volt">
                  {formatInteger(r.paidCount, locale)}
                </td>
                <td className="num py-2.5 pr-3 text-right text-fog">
                  {formatMoney(r.feeAmount, locale)}
                </td>
                <td className="num py-2.5 text-right font-semibold">
                  {formatMoney(r.paidAmount, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ReportShell>
  );
}
