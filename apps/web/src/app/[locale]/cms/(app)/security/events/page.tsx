import Link from "next/link";
import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeLabel, codeOptions, securityTarget } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatDateTimeWib, formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listSecurityEvents } from "@/server/cms/security";

const BASE = "/cms/security/events";

/** Riwayat serangan — hanya baca, barisnya terkunci di database (D-077). */
export default async function SecurityEventsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "security.view");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listSecurityEvents(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.securityEvents")}
      intro={t("cms.intro.securityEvents")}
      basePath={localePath(locale, BASE)}
      params={lp}
      exportHref={`/api/cms/export/security-events?locale=${locale}`}
      result={result}
      rowKey={(r) => r.id}
      rowLabel={(r) => `${codeLabel("securityType", r.type, locale)} ${r.ip}`}
      facets={[
        {
          key: "severity",
          field: "security.severity",
          options: codeOptions("severity", locale),
        },
        { key: "type", field: "security.type", options: codeOptions("securityType", locale) },
        { key: "period", field: "security.period", options: codeOptions("period", locale) },
      ]}
      columns={[
        {
          field: "security.lastSeen",
          cell: (r) => (
            <time dateTime={r.lastSeen.toISOString()}>{formatDateTimeWib(r.lastSeen)}</time>
          ),
        },
        {
          field: "security.type",
          cell: (r) => <CodeLabel domain="securityType" code={r.type} locale={locale} />,
        },
        {
          field: "security.severity",
          cell: (r) => <CodeLabel domain="severity" code={r.severity} locale={locale} />,
        },
        {
          field: "security.ip",
          cell: (r) => (
            <Link
              href={`${localePath(locale, BASE)}?q=${encodeURIComponent(r.ip)}`}
              className="num hover:text-volt"
            >
              {r.ip}
            </Link>
          ),
        },
        {
          field: "security.path",
          cell: (r) => (
            <span className="line-clamp-2 max-w-[320px] text-[13px] [overflow-wrap:anywhere]">
              {securityTarget(r.path, locale)}
            </span>
          ),
        },
        {
          field: "security.count",
          align: "right",
          cell: (r) => formatInteger(r.count, locale),
        },
        {
          field: "security.detail",
          cell: (r) => (
            <span
              title={`${r.detail} ${r.userAgent}`.trim()}
              className="line-clamp-2 max-w-[260px] text-[13px] text-fog [overflow-wrap:anywhere]"
            >
              {/^[A-Z_]*$/.test(r.detail) ? "—" : r.detail}
            </span>
          ),
        },
      ]}
    />
  );
}
