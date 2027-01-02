import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BarList } from "@/components/cms/bar-list";
import { DataTable } from "@/components/cms/data-table";
import { Forbidden } from "@/components/cms/forbidden";
import { CmsPage, PageHeader, Panel, StatGrid, StatTile } from "@/components/cms/page";
import { TrendChart } from "@/components/cms/trend-chart";
import { Button, buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { codeLabel } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { formatDateTimeWib, formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { getSecurityOverview } from "@/server/cms/security";

import { resolveSecurityAlertAction } from "./actions";

export const dynamic = "force-dynamic";

/** Ringkasan keamanan (D-077): percobaan serangan, login CMS, dan hasil cek keutuhan data. */
export default async function SecurityPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "security.view");
  if (!actor) return <Forbidden locale={locale} />;

  const t = createTranslator(locale);
  const data = await getSecurityOverview(actor);
  const int = (n: number) => formatInteger(n, locale);
  const eventsPath = localePath(locale, "/cms/security/events");

  return (
    <CmsPage className="space-y-5">
      <PageHeader
        title={t("cms.items.securityOverview")}
        intro={t("cms.intro.securityOverview")}
        actions={
          <Link href={eventsPath} className={buttonClasses({ variant: "secondary", size: "sm" })}>
            {t("cms.security.seeEvents")}
          </Link>
        }
      />

      <StatGrid>
        <StatTile
          label={t("cms.security.attempts24h")}
          value={int(data.last24h)}
          testId="security-attempts"
        />
        <StatTile
          label={t("cms.security.critical24h")}
          value={int(data.critical24h)}
          tone={data.critical24h > 0 ? "peach" : "bone"}
        />
        <StatTile
          label={t("cms.security.integrity")}
          value={
            data.check
              ? codeLabel("integrityResult", data.check.ok ? "ok" : "broken", locale)
              : t("cms.security.never")
          }
          tone={data.check && !data.check.ok ? "peach" : "bone"}
        >
          {data.check ? (
            <p className="mt-1.5 text-[12px] text-fog">
              {t("cms.security.checkedAt", { time: formatDateTimeWib(data.check.finishedAt) })}
            </p>
          ) : null}
        </StatTile>
      </StatGrid>

      <Panel title={t("cms.security.alerts")} data-testid="security-alerts">
        {data.alerts.length === 0 ? (
          <p className="text-[13px] text-fog">{t("cms.security.noAlerts")}</p>
        ) : (
          <ul className="space-y-2">
            {data.alerts.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-start gap-3 border border-peach bg-graphite p-3 text-[13px]"
              >
                <AlertTriangle
                  size={16}
                  className="mt-0.5 shrink-0 text-peach"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 basis-[200px]">
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-fog">
                    {a.message} {formatDateTimeWib(a.createdAt)}
                  </p>
                </div>
                <form action={resolveSecurityAlertAction.bind(null, a.id, locale)}>
                  <Button type="submit" size="sm" variant="secondary">
                    {t("cms.security.markDone")}
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={t("cms.security.trend")}>
        <TrendChart
          locale={locale}
          label={t("cms.security.trend")}
          hint={t("cms.analytics.chartHint")}
          names={[t("cms.security.attempts")]}
          points={data.series.map((d) => ({
            label: `${d.date.slice(8)}/${d.date.slice(5, 7)}`,
            values: [d.count],
            texts: [int(d.count)],
          }))}
        />
      </Panel>

      <div className="grid gap-4 min-[1180px]:grid-cols-2">
        <Panel title={t("cms.security.types")}>
          <BarList
            label={t("cms.security.types")}
            empty={t("cms.security.noAttacks")}
            rows={data.types.map((r) => ({
              key: r.type,
              name: (
                <Link href={`${eventsPath}?f_type=${r.type}`} className="hover:text-volt">
                  {codeLabel("securityType", r.type, locale)}
                </Link>
              ),
              value: r.count,
              text: int(r.count),
            }))}
          />
        </Panel>
        <Panel title={t("cms.security.topIps")} intro={t("cms.security.blockHint")}>
          <DataTable
            label={t("cms.security.topIps")}
            rows={data.ips}
            rowKey={(r) => r.ip}
            empty={t("cms.security.noAttacks")}
            columns={[
              {
                key: "ip",
                label: t("cms.security.colIp"),
                cell: (r) => (
                  <Link
                    href={`${eventsPath}?q=${encodeURIComponent(r.ip)}`}
                    className="num font-semibold hover:text-volt"
                  >
                    {r.ip}
                  </Link>
                ),
              },
              {
                key: "count",
                label: t("cms.security.attempts"),
                align: "right",
                cell: (r) => int(r.count),
              },
              {
                key: "last",
                label: t("cms.security.colTime"),
                cell: (r) => <span className="text-fog">{formatDateTimeWib(r.lastSeen)}</span>,
              },
              {
                key: "block",
                label: t("cms.security.colAction"),
                align: "right",
                cell: (r) =>
                  r.blocked ? (
                    <span className="text-fog">{t("cms.security.blocked")}</span>
                  ) : r.ip === "unknown" ? (
                    "—"
                  ) : (
                    <Link
                      href={`${localePath(locale, "/cms/customers/blacklist/new")}?ip=${encodeURIComponent(r.ip)}`}
                      className="font-semibold text-peach hover:underline"
                    >
                      {t("cms.security.block")}
                    </Link>
                  ),
              },
            ]}
          />
        </Panel>
      </div>

      <Panel title={t("cms.security.logins")}>
        <DataTable
          label={t("cms.security.logins")}
          rows={data.logins}
          rowKey={(r) => r.id}
          empty={t("cms.security.noLogins")}
          columns={[
            {
              key: "time",
              label: t("cms.security.colTime"),
              cell: (r) => formatDateTimeWib(r.lastSeen),
            },
            { key: "who", label: t("cms.security.colAccount"), cell: (r) => r.detail || "—" },
            {
              key: "ip",
              label: t("cms.security.colIp"),
              cell: (r) => <span className="num">{r.ip}</span>,
            },
            {
              key: "ua",
              label: t("cms.security.colDevice"),
              wrap: true,
              cell: (r) => <span className="text-[12px] text-fog">{r.userAgent || "—"}</span>,
            },
          ]}
        />
      </Panel>
    </CmsPage>
  );
}
