import { AlertTriangle, ArrowDownRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { getCmsDashboardData, getCmsMonthlySummary } from "@/server/cms/dashboard";
import { countOpenRefunds } from "@/server/refunds/service";

import { RevenueLineChart } from "./revenue-chart";

export const dynamic = "force-dynamic";

function DeltaBadge({ pct, label }: { pct: number | null; label: string }) {
  if (pct === null) return null;
  const up = pct >= 0;
  return (
    <span
      className={cx(
        "mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium",
        up ? "text-volt" : "text-peach",
      )}
    >
      {up ? (
        <ArrowUpRight size={14} aria-hidden="true" />
      ) : (
        <ArrowDownRight size={14} aria-hidden="true" />
      )}
      {pct > 0 ? `+${pct}%` : `${pct}%`} {label}
    </span>
  );
}

export default async function CmsDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "dashboard.view");
  if (!actor) return <Forbidden locale={locale} />;

  const t = createTranslator(locale);
  const [data, month, openRefunds] = await Promise.all([
    getCmsDashboardData(actor),
    getCmsMonthlySummary(actor),
    countOpenRefunds(),
  ]);
  const monthName = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(month.monthStart);

  return (
    <div className="min-w-0 space-y-6 px-6 py-5 max-[600px]:px-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="t-h2">{t("cms.items.dashboardOverview")}</h1>
          <p className="mt-1 text-[13.5px] text-fog">{t("cms.intro.dashboardOverview")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={localePath(locale, "/cms/orders/action")}
            className="border border-steel bg-carbon px-3 py-1.5 text-[13px] font-medium text-bone hover:border-volt"
          >
            {t("cms.items.ordersAction")} ({data.kpis.needsActionCount})
          </Link>
          <Link
            href={localePath(locale, "/cms/orders/refunds")}
            className="border border-steel bg-carbon px-3 py-1.5 text-[13px] font-medium text-bone hover:border-volt"
          >
            {t("cms.items.ordersRefunds")} ({openRefunds})
          </Link>
        </div>
      </div>

      {/* Ringkasan bulan berjalan (feedback klien) */}
      <section aria-labelledby="month-title">
        <h2 id="month-title" className="t-micro mb-2 text-fog">
          {t("cms.dashboard.monthTitle", { month: monthName })}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-steel bg-carbon p-4">
            <h3 className="text-[12px] text-fog">{t("cms.dashboard.monthOrders")}</h3>
            <p className="t-num-xl num mt-1">{formatInteger(month.orders, locale)}</p>
            <DeltaBadge pct={month.ordersDeltaPct} label={t("cms.dashboard.vsLastMonth")} />
          </div>
          <div className="border border-steel bg-carbon p-4">
            <h3 className="text-[12px] text-fog">{t("cms.dashboard.monthRevenue")}</h3>
            <p className="t-num-xl num mt-1">{formatMoney(month.revenue, locale)}</p>
            <DeltaBadge pct={month.revenueDeltaPct} label={t("cms.dashboard.vsLastMonth")} />
          </div>
          <div className="border border-steel bg-carbon p-4">
            <h3 className="text-[12px] text-fog">{t("cms.dashboard.monthCost")}</h3>
            <p className="t-num-xl num mt-1">{formatMoney(month.cost, locale)}</p>
            <p className="mt-1.5 text-[12px] text-fog">
              {t("cms.dashboard.monthGross", { amount: formatMoney(month.grossProfit, locale) })}
            </p>
          </div>
          <div className="border border-steel bg-carbon p-4">
            <h3 className="text-[12px] text-fog">{t("cms.dashboard.totalUsers")}</h3>
            <p className="t-num-xl num mt-1">{formatInteger(month.users, locale)}</p>
            <p className="mt-1.5 text-[12px] text-fog">
              {t("cms.dashboard.newUsers", { count: formatInteger(month.newUsers, locale) })}
            </p>
          </div>
        </div>
      </section>

      {/* 4 KPI Tile hari ini (09 §7) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <section className="border border-steel bg-carbon p-4">
          <h2 className="text-[12px] text-fog">{t("cms.dashboard.kpiRevenue")}</h2>
          <p className="t-num-xl num mt-1">{formatMoney(data.kpis.todayRevenue, locale)}</p>
          <DeltaBadge pct={data.kpis.revenueDeltaPct} label={t("cms.dashboard.vsYesterday")} />
        </section>

        <section className="border border-steel bg-carbon p-4">
          <h2 className="text-[12px] text-fog">{t("cms.dashboard.kpiProfit")}</h2>
          <p className="t-num-xl num mt-1">{formatMoney(data.kpis.todayProfit, locale)}</p>
          <DeltaBadge pct={data.kpis.profitDeltaPct} label={t("cms.dashboard.vsYesterday")} />
        </section>

        <section className="border border-steel bg-carbon p-4">
          <h2 className="text-[12px] text-fog">{t("cms.dashboard.kpiOrders")}</h2>
          <p className="t-num-xl num mt-1">
            {formatInteger(data.kpis.todaySuccess, locale)}{" "}
            <span className="text-[14px] font-normal text-peach">
              / {formatInteger(data.kpis.todayFailed, locale)} {t("cms.dashboard.failedWord")}
            </span>
          </p>
          <p className="mt-1.5 text-[12px] text-fog">
            {t("cms.dashboard.avgDelivery", { sec: data.kpis.avgDeliverySeconds })}
          </p>
        </section>

        <section className="border border-steel bg-carbon p-4">
          <h2 className="text-[12px] text-fog">{t("cms.dashboard.kpiAttention")}</h2>
          <p
            className={cx(
              "t-num-xl num mt-1",
              data.kpis.needsActionCount > 0 ? "text-peach" : "text-volt",
            )}
          >
            {formatInteger(data.kpis.needsActionCount, locale)}
          </p>
          <p className="mt-1.5 text-[12px] text-fog">
            {t("cms.dashboard.activeAlerts", { count: data.kpis.unresolvedAlertsCount })}
          </p>
        </section>
      </div>

      {/* Grafik omzet 30 hari */}
      <section className="min-w-0 border border-steel bg-carbon p-5">
        <h2 className="t-h3 mb-4">{t("cms.dashboard.chartTitle")}</h2>
        <RevenueLineChart
          series={data.series30d}
          locale={locale}
          ariaLabel={t("cms.dashboard.chartTitle")}
          currentLabel={t("cms.dashboard.chartCurrent")}
          previousLabel={t("cms.dashboard.chartPrevious")}
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Top 10 Perlu tindakan */}
        <section className="min-w-0 border border-steel bg-carbon p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="t-h3">{t("cms.dashboard.needsActionTitle")}</h2>
            <Link
              href={localePath(locale, "/cms/orders/action")}
              className="text-[13px] text-fog hover:text-volt"
            >
              {t("home.seeAll")}
            </Link>
          </div>
          {data.needsActionRows.length === 0 ? (
            <p className="text-[13px] text-fog">{t("cms.dashboard.needsActionEmpty")}</p>
          ) : (
            <div className="overflow-x-auto" tabIndex={0}>
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-steel text-fog">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Invoice</th>
                    <th className="py-2 pr-3 font-medium">{t("cms.dashboard.colProduct")}</th>
                    <th className="py-2 pr-3 font-medium">{t("cms.dashboard.colStatus")}</th>
                    <th className="py-2 pr-3 text-right font-medium">Total</th>
                    <th className="py-2 font-medium">{t("cms.dashboard.colTime")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-steel">
                  {data.needsActionRows.map((o) => (
                    <tr key={o.id} className="hover:bg-graphite">
                      <td className="py-2.5 pr-3 font-mono">
                        <Link
                          href={localePath(locale, `/cms/orders/${o.id}`)}
                          className="text-volt hover:underline"
                        >
                          {o.invoice}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3">
                        {o.gameName} · <span className="text-fog">{o.skuName}</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <CodeLabel domain="orderStatus" code={o.status} locale={locale} />
                      </td>
                      <td className="num py-2.5 pr-3 text-right">{formatMoney(o.total, locale)}</td>
                      <td className="py-2.5 text-fog">{formatDateTimeWib(o.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Saldo supplier + alert */}
        <section className="min-w-0 space-y-4 border border-steel bg-carbon p-5">
          <div>
            <h2 className="t-h3 mb-3">{t("cms.dashboard.supplierBalancesTitle")}</h2>
            {data.suppliers.length === 0 ? (
              <p className="text-[13px] text-fog">—</p>
            ) : (
              <ul className="space-y-3">
                {data.suppliers.map((s) => (
                  <li key={s.id} className="border border-steel bg-graphite p-3">
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="font-semibold text-bone">{s.name}</span>
                      <span className={cx("num font-bold", s.isLow ? "text-peach" : "text-volt")}>
                        {formatMoney(s.balance, locale)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full bg-void" aria-hidden="true">
                      <div
                        className={cx("h-full", s.isLow ? "bg-peach" : "bg-volt")}
                        style={{ width: `${s.ratioPct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-fog">
                      {t("cms.dashboard.thresholdLabel")}:{" "}
                      {formatMoney(s.lowBalanceThreshold, locale)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {data.alerts.length > 0 ? (
            <div>
              <h3 className="t-micro mb-2 text-peach">{t("cms.dashboard.alertsTitle")}</h3>
              <ul className="space-y-2">
                {data.alerts.map((a) => (
                  <li
                    key={a.id}
                    className="flex gap-2 border border-peach/40 bg-graphite p-2.5 text-[12px]"
                  >
                    <AlertTriangle
                      size={14}
                      className="mt-0.5 shrink-0 text-peach"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-bone">{a.title}</p>
                      <p className="text-fog">{a.message}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
