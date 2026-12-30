import Link from "next/link";
import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeLabel, codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { listHref, readListParams } from "@/lib/cms-url";
import { formatDateTimeWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { getRefundSummary, listCmsRefunds } from "@/server/refunds/service";

const BASE = "/cms/orders/refunds";

/** Permintaan refund (D-068): ringkasan Owner di atas, daftar pengajuan di bawah. */
export default async function CmsRefundsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "orders.view");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const [result, summary] = await Promise.all([listCmsRefunds(actor, lp), getRefundSummary(actor)]);
  const basePath = localePath(locale, BASE);
  const tile = "border border-steel bg-carbon p-4";

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.ordersRefunds")}
      intro={t("cms.intro.ordersRefunds")}
      basePath={basePath}
      params={lp}
      result={result}
      summary={
        <dl
          data-testid="refund-summary"
          className="mt-3 grid grid-cols-4 gap-3 text-[13px] max-[1180px]:grid-cols-2 max-[600px]:grid-cols-1"
        >
          <div className={tile}>
            <dt className="text-fog">{t("cms.refund.summary.open")}</dt>
            <dd className="mt-1">
              <Link
                href={listHref(basePath, lp, { filter: ["status", "open"] })}
                className="num block text-[22px] leading-8 font-bold hover:text-volt"
              >
                {formatInteger(summary.openCount, locale)}
              </Link>
              <span className="num text-fog">{formatMoney(summary.openAmount, locale)}</span>
            </dd>
          </div>
          <div className={tile}>
            <dt className="text-fog">{t("cms.refund.summary.month")}</dt>
            <dd className="mt-1">
              <span className="num block text-[22px] leading-8 font-bold">
                {formatMoney(summary.monthAmount, locale)}
              </span>
              <span className="text-fog">
                {t("cms.refund.summary.monthCount", {
                  count: formatInteger(summary.monthCount, locale),
                })}
              </span>
            </dd>
          </div>
          <div className={tile}>
            <dt className="text-fog">{t("cms.refund.summary.split")}</dt>
            <dd className="mt-1 space-y-1">
              {(["BALANCE", "TRANSFER"] as const).map((d) => (
                <span key={d} className="flex justify-between gap-3">
                  <span>{codeLabel("refundDestination", d, locale)}</span>
                  <b className="num">
                    {formatMoney(d === "BALANCE" ? summary.balance : summary.transfer, locale)}
                  </b>
                </span>
              ))}
            </dd>
          </div>
          <div className={tile}>
            <dt className="text-fog">{t("cms.refund.summary.reasons")}</dt>
            <dd className="mt-1 space-y-1">
              {summary.reasons.length === 0 ? <span>–</span> : null}
              {summary.reasons.map((r) => (
                <span key={r.reason} className="flex justify-between gap-3">
                  <span>{codeLabel("refundReason", r.reason, locale)}</span>
                  <b className="num">{formatInteger(r.count, locale)}</b>
                </span>
              ))}
            </dd>
          </div>
        </dl>
      }
      rowKey={(r) => r.id}
      rowLabel={(r) => r.order.invoice}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        {
          key: "status",
          field: "refund.status",
          options: [
            { value: "open", label: t("cms.refund.summary.open") },
            ...codeOptions("refundStatus", locale),
          ],
        },
        { key: "reason", field: "refund.reason", options: codeOptions("refundReason", locale) },
        {
          key: "destination",
          field: "refund.destination",
          options: codeOptions("refundDestination", locale),
        },
      ]}
      groupBy={[
        {
          key: "status",
          field: "refund.status",
          get: (r) => ({
            key: r.status,
            label: <CodeLabel domain="refundStatus" code={r.status} locale={locale} />,
          }),
        },
        {
          key: "reason",
          field: "refund.reason",
          get: (r) => ({ key: r.reason, label: codeLabel("refundReason", r.reason, locale) }),
        },
      ]}
      columns={[
        {
          field: "order.invoice",
          cell: (r) => <span className="font-mono text-[13px]">{r.order.invoice}</span>,
        },
        {
          field: "refund.createdAt",
          cell: (r) => <span className="text-fog">{formatDateTimeWib(r.createdAt)}</span>,
        },
        {
          field: "order.product",
          cell: (r) => {
            const line = r.order.lines[0];
            return line ? `${line.gameNameId} · ${line.skuNameId}` : "–";
          },
        },
        {
          field: "refund.reason",
          cell: (r) => codeLabel("refundReason", r.reason, locale),
        },
        {
          field: "refund.destination",
          cell: (r) => codeLabel("refundDestination", r.destination, locale),
        },
        {
          field: "refund.status",
          cell: (r) => <CodeLabel domain="refundStatus" code={r.status} locale={locale} />,
        },
        {
          field: "refund.amount",
          align: "right",
          cell: (r) => <span className="num">{formatMoney(r.amount, locale)}</span>,
          aggregate: (rows) =>
            formatMoney(
              rows.reduce((sum, r) => sum + r.amount, 0n),
              locale,
            ),
        },
      ]}
    />
  );
}
