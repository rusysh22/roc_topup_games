import { AlertTriangle, ArrowDownRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { DataTable } from "@/components/cms/data-table";
import { Forbidden } from "@/components/cms/forbidden";
import { CmsPage, PageHeader, Panel, StatGrid, StatTile } from "@/components/cms/page";
import { buttonClasses } from "@/components/ui/button";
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
    <CmsPage className="space-y-6">
      <PageHeader
        title={t("cms.items.dashboardOverview")}
        intro={t("cms.intro.dashboardOverview")}
        actions={(
          [
            ["/cms/orders/action", t("cms.items.ordersAction"), data.kpis.needsActionCount],
            ["/cms/orders/refunds", t("cms.items.ordersRefunds"), openRefunds],
          ] as const
        ).map(([href, label, count]) => (
          <Link
            key={href}
            href={localePath(locale, href)}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            {label} ({count})
          </Link>
        ))}
      />

      {/* Ringkasan bulan berjalan (feedback klien) */}
      <section aria-labelledby="month-title">
        <h2 id="month-title" className="t-micro mb-2 text-fog">
          {t("cms.dashboard.monthTitle", { month: monthName })}
        </h2>
        <StatGrid>
          <StatTile
            as="h3"
            label={t("cms.dashboard.monthOrders")}
            value={formatInteger(month.orders, locale)}
          >
            <DeltaBadge pct={month.ordersDeltaPct} label={t("cms.dashboard.vsLastMonth")} />
          </StatTile>
          <StatTile
            as="h3"
            label={t("cms.dashboard.monthRevenue")}
            value={formatMoney(month.revenue, locale)}
          >
            <DeltaBadge pct={month.revenueDeltaPct} label={t("cms.dashboard.vsLastMonth")} />
          </StatTile>
          <StatTile
            as="h3"
            label={t("cms.dashboard.monthCost")}
            value={formatMoney(month.cost, locale)}
          >
            <p className="mt-1.5 text-[12px] text-fog">
              {t("cms.dashboard.monthGross", { amount: formatMoney(month.grossProfit, locale) })}
            </p>
          </StatTile>
          <StatTile
            as="h3"
            label={t("cms.dashboard.totalUsers")}
            value={formatInteger(month.users, locale)}
          >
            <p className="mt-1.5 text-[12px] text-fog">
              {t("cms.dashboard.newUsers", { count: formatInteger(month.newUsers, locale) })}
            </p>
          </StatTile>
        </StatGrid>
      </section>

      {/* 4 KPI Tile hari ini (09 §7) */}
      <StatGrid>
        <StatTile
          label={t("cms.dashboard.kpiRevenue")}
          value={formatMoney(data.kpis.todayRevenue, locale)}
        >
          <DeltaBadge pct={data.kpis.revenueDeltaPct} label={t("cms.dashboard.vsYesterday")} />
        </StatTile>
        <StatTile
          label={t("cms.dashboard.kpiProfit")}
          value={formatMoney(data.kpis.todayProfit, locale)}
        >
          <DeltaBadge pct={data.kpis.profitDeltaPct} label={t("cms.dashboard.vsYesterday")} />
        </StatTile>
        <StatTile
          label={t("cms.dashboard.kpiOrders")}
          value={
            <>
              {formatInteger(data.kpis.todaySuccess, locale)}{" "}
              <span className="text-[14px] font-normal text-peach">
                / {formatInteger(data.kpis.todayFailed, locale)} {t("cms.dashboard.failedWord")}
              </span>
            </>
          }
        >
          <p className="mt-1.5 text-[12px] text-fog">
            {t("cms.dashboard.avgDelivery", { sec: data.kpis.avgDeliverySeconds })}
          </p>
        </StatTile>
        <StatTile
          label={t("cms.dashboard.kpiAttention")}
          value={formatInteger(data.kpis.needsActionCount, locale)}
          tone={data.kpis.needsActionCount > 0 ? "peach" : "volt"}
        >
          <p className="mt-1.5 text-[12px] text-fog">
            {t("cms.dashboard.activeAlerts", { count: data.kpis.unresolvedAlertsCount })}
          </p>
        </StatTile>
      </StatGrid>

      {/* Grafik omzet 30 hari */}
      <Panel title={t("cms.dashboard.chartTitle")}>
        <RevenueLineChart
          series={data.series30d}
          locale={locale}
          ariaLabel={t("cms.dashboard.chartTitle")}
          currentLabel={t("cms.dashboard.chartCurrent")}
          previousLabel={t("cms.dashboard.chartPrevious")}
        />
      </Panel>

      <div className="grid gap-4 min-[1180px]:grid-cols-3">
        {/* Top 10 Perlu tindakan */}
        <Panel
          title={t("cms.dashboard.needsActionTitle")}
          className="min-[1180px]:col-span-2"
          actions={
            <Link
              href={localePath(locale, "/cms/orders/action")}
              className="text-[13px] text-fog hover:text-volt"
            >
              {t("home.seeAll")}
            </Link>
          }
        >
          <DataTable
            label={t("cms.dashboard.needsActionTitle")}
            rows={data.needsActionRows}
            rowKey={(o) => o.id}
            empty={t("cms.dashboard.needsActionEmpty")}
            columns={[
              {
                key: "invoice",
                label: t("cms.dashboard.colInvoice"),
                cell: (o) => (
                  <Link
                    href={localePath(locale, `/cms/orders/${o.id}`)}
                    className="font-mono text-[13px] font-semibold hover:text-volt"
                  >
                    {o.invoice}
                  </Link>
                ),
              },
              {
                key: "product",
                label: t("cms.dashboard.colProduct"),
                wrap: true,
                cell: (o) => (
                  <>
                    {o.gameName} · <span className="text-fog">{o.skuName}</span>
                  </>
                ),
              },
              {
                key: "status",
                label: t("cms.dashboard.colStatus"),
                cell: (o) => <CodeLabel domain="orderStatus" code={o.status} locale={locale} />,
              },
              {
                key: "total",
                label: t("cms.dashboard.colTotal"),
                align: "right",
                cell: (o) => formatMoney(o.total, locale),
              },
              {
                key: "time",
                label: t("cms.dashboard.colTime"),
                cell: (o) => <span className="text-fog">{formatDateTimeWib(o.createdAt)}</span>,
              },
            ]}
          />
        </Panel>

        {/* Saldo supplier + alert */}
        <Panel className="space-y-4">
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
        </Panel>
      </div>
    </CmsPage>
  );
}
