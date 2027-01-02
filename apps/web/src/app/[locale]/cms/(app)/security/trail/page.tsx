import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeLabel, codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatDateTimeWib, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listOrderTrail } from "@/server/cms/security";

/** Jejak pesanan & pembayaran — hanya baca, tiap baris dicocokkan dengan segelnya (D-076). */
export default async function OrderTrailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "audit.view");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listOrderTrail(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.securityTrail")}
      intro={t("cms.intro.securityTrail")}
      basePath={localePath(locale, "/cms/security/trail")}
      params={lp}
      exportHref={`/api/cms/export/order-trail?locale=${locale}`}
      result={result}
      rowKey={(r) => r.id}
      rowLabel={(r) => `${r.order.invoice} ${codeLabel("orderEvent", r.type, locale)}`}
      rowHref={(r) => localePath(locale, `/cms/orders/${r.orderId}`)}
      facets={[
        { key: "type", field: "trail.type", options: codeOptions("orderEvent", locale) },
        { key: "period", field: "security.period", options: codeOptions("period", locale) },
      ]}
      columns={[
        {
          field: "trail.createdAt",
          cell: (r) => (
            <time dateTime={r.createdAt.toISOString()}>{formatDateTimeWib(r.createdAt)}</time>
          ),
        },
        {
          field: "trail.invoice",
          cell: (r) => (
            <span className="font-mono text-[13px] font-semibold">{r.order.invoice}</span>
          ),
        },
        { field: "trail.type", cell: (r) => codeLabel("orderEvent", r.type, locale) },
        {
          field: "trail.status",
          cell: (r) => <CodeLabel domain="orderStatus" code={r.toStatus} locale={locale} />,
        },
        {
          field: "trail.actor",
          cell: (r) => (
            <span title={r.actor}>
              {r.actorName || codeLabel("trailActor", r.actorKind, locale)}
            </span>
          ),
        },
        {
          field: "trail.total",
          align: "right",
          cell: (r) => formatMoney(r.order.total, locale),
        },
        {
          field: "trail.seal",
          cell: (r) => <CodeLabel domain="sealState" code={r.seal} locale={locale} />,
        },
      ]}
    />
  );
}
