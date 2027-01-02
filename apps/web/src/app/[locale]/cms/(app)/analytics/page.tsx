import { notFound } from "next/navigation";

import { BarList } from "@/components/cms/bar-list";
import { DataTable } from "@/components/cms/data-table";
import { DateRangeFilter } from "@/components/cms/date-range-filter";
import { Forbidden } from "@/components/cms/forbidden";
import { CmsPage, PageHeader, Panel, StatGrid, StatTile } from "@/components/cms/page";
import { TrendChart } from "@/components/cms/trend-chart";
import { createTranslator } from "@/i18n";
import { codeLabel } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { formatInteger, formatScaled } from "@/lib/format";
import { actorWith } from "@/server/cms-auth";
import { getWebAnalytics } from "@/server/cms/analytics";

export const dynamic = "force-dynamic";

/** Analitik web (D-077): kunjungan toko, asalnya, dan berapa yang jadi membeli. */
export default async function WebAnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "analytics.view");
  if (!actor) return <Forbidden locale={locale} />;

  const sp = await searchParams;
  const data = await getWebAnalytics(actor, {
    from: typeof sp.from === "string" ? sp.from : undefined,
    to: typeof sp.to === "string" ? sp.to : undefined,
  });
  const t = createTranslator(locale);
  const int = (n: number) => formatInteger(n, locale);
  const { totals, funnel } = data;
  const share = (n: number, of: number) =>
    of > 0 ? `${formatScaled(Math.round((n / of) * 1000), 1, locale)}%` : "—";
  const empty = t("cms.analytics.empty");
  const delta = (pct: number | null) =>
    pct === null ? null : (
      <p className="mt-1.5 text-[12px] text-fog">
        {pct > 0 ? `+${pct}` : pct}% {t("cms.analytics.vsPrevious")}
      </p>
    );
  const shareRows = (
    rows: readonly { key: string; views: number }[],
    name: (k: string) => string,
  ) =>
    rows.map((r) => ({
      key: r.key || "direct",
      name: name(r.key),
      value: r.views,
      text: int(r.views),
      note: share(r.views, totals.views),
    }));

  return (
    <CmsPage className="space-y-5">
      <PageHeader title={t("cms.items.webAnalytics")} intro={t("cms.intro.webAnalytics")} />
      <DateRangeFilter locale={locale} from={data.range.fromStr} to={data.range.toStr} />

      <StatGrid>
        <StatTile
          label={t("cms.analytics.visitors")}
          value={int(totals.visitors)}
          testId="analytics-visitors"
        >
          {delta(totals.visitorsDeltaPct)}
          <p className="mt-1 text-[12px] text-fog">{t("cms.analytics.visitorsHint")}</p>
        </StatTile>
        <StatTile
          label={t("cms.analytics.views")}
          value={int(totals.views)}
          testId="analytics-views"
        >
          {delta(totals.viewsDeltaPct)}
        </StatTile>
        <StatTile
          label={t("cms.analytics.perVisitor")}
          value={
            totals.visitors > 0
              ? formatScaled(Math.round((totals.views / totals.visitors) * 10), 1, locale)
              : "—"
          }
        />
        <StatTile label={t("cms.analytics.conversion")} value={share(funnel.paid, funnel.visitors)}>
          <p className="mt-1.5 text-[12px] text-fog">{t("cms.analytics.conversionHint")}</p>
        </StatTile>
      </StatGrid>

      <Panel title={t("cms.analytics.trend")}>
        <TrendChart
          locale={locale}
          label={t("cms.analytics.trend")}
          hint={t("cms.analytics.chartHint")}
          names={[t("cms.analytics.visitors"), t("cms.analytics.views")]}
          points={data.series.map((d) => ({
            label: `${d.date.slice(8)}/${d.date.slice(5, 7)}`,
            values: [d.visitors, d.views],
            texts: [int(d.visitors), int(d.views)],
          }))}
        />
      </Panel>

      <div className="grid gap-4 min-[1180px]:grid-cols-2">
        <Panel title={t("cms.analytics.funnel")} intro={t("cms.analytics.funnelIntro")}>
          <BarList
            label={t("cms.analytics.funnel")}
            empty={empty}
            rows={(
              [
                ["visitors", t("cms.analytics.stepVisitors"), funnel.visitors],
                ["product", t("cms.analytics.stepProduct"), funnel.product],
                ["orders", t("cms.analytics.stepOrders"), funnel.orders],
                ["paid", t("cms.analytics.stepPaid"), funnel.paid],
                ["success", t("cms.analytics.stepSuccess"), funnel.success],
              ] as const
            ).map(([key, name, value]) => ({
              key,
              name,
              value,
              text: int(value),
              note: share(value, funnel.visitors),
            }))}
          />
        </Panel>
        <Panel title={t("cms.analytics.hours")}>
          <TrendChart
            locale={locale}
            label={t("cms.analytics.hours")}
            hint={t("cms.analytics.chartHint")}
            names={[t("cms.analytics.views")]}
            points={data.hours.map((h) => ({
              label: `${h.key}.00`,
              values: [h.views],
              texts: [int(h.views)],
            }))}
          />
        </Panel>

        <Panel title={t("cms.analytics.topPages")}>
          <BarList
            label={t("cms.analytics.topPages")}
            empty={empty}
            rows={shareRows(data.pages, (k) =>
              k === "/" ? codeLabel("pageKind", "HOME", locale) : k,
            )}
          />
        </Panel>
        <Panel title={t("cms.analytics.sources")}>
          <BarList
            label={t("cms.analytics.sources")}
            empty={empty}
            rows={shareRows(data.sources, (k) => k || t("cms.analytics.direct"))}
          />
        </Panel>
        <Panel title={t("cms.analytics.kinds")}>
          <BarList
            label={t("cms.analytics.kinds")}
            empty={empty}
            rows={shareRows(data.kinds, (k) => codeLabel("pageKind", k, locale))}
          />
        </Panel>
        <Panel title={t("cms.analytics.devices")}>
          <BarList
            label={t("cms.analytics.devices")}
            empty={empty}
            rows={shareRows(data.devices, (k) => codeLabel("device", k, locale))}
          />
        </Panel>
      </div>

      <Panel title={t("cms.analytics.dailyTable")} intro={t("cms.analytics.privacy")}>
        <DataTable
          label={t("cms.analytics.dailyTable")}
          rows={[...data.series].reverse()}
          rowKey={(r) => r.date}
          empty={empty}
          columns={[
            {
              key: "date",
              label: t("cms.reports.colDate"),
              cell: (r) => <span className="num font-semibold">{r.date}</span>,
            },
            {
              key: "visitors",
              label: t("cms.analytics.visitors"),
              align: "right",
              cell: (r) => int(r.visitors),
            },
            {
              key: "views",
              label: t("cms.analytics.views"),
              align: "right",
              cell: (r) => int(r.views),
            },
          ]}
        />
      </Panel>
    </CmsPage>
  );
}
