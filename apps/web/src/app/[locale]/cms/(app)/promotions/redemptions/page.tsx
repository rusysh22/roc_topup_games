import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatDateTimeWib, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listCmsPromoRedemptions } from "@/server/cms/customers";
import { db } from "@/server/db";

const BASE = "/cms/promotions/redemptions";

/** Daftar redeem kode promo (feedback klien, OI-18). Filter per kode lewat facet "Kode promo". */
export default async function CmsRedemptionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "promos.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const [result, promos] = await Promise.all([
    listCmsPromoRedemptions(actor, lp),
    db.promoCode.findMany({
      select: { id: true, code: true },
      orderBy: { code: "asc" },
      take: 200,
    }),
  ]);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.promoRedemptions")}
      intro={t("cms.intro.promoRedemptions")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.order.invoice}
      rowHref={(r) => localePath(locale, `/cms/orders/${r.order.id}`)}
      facets={[
        {
          key: "promo",
          field: "redemption.promo",
          options: promos.map((p) => ({ value: p.id, label: p.code })),
        },
        {
          key: "status",
          field: "redemption.status",
          options: codeOptions("promoRedemptionStatus", locale),
        },
      ]}
      columns={[
        {
          field: "redemption.promo",
          cell: (r) => <span className="font-mono text-[13px] font-semibold">{r.promo.code}</span>,
        },
        {
          field: "order.invoice",
          cell: (r) => <span className="font-mono text-[13px]">{r.order.invoice}</span>,
        },
        {
          field: "redemption.buyer",
          cell: (r) => (
            <span className="text-[13px]">
              {r.order.user?.name ?? "–"}
              <span className="block text-fog">{r.order.email || "–"}</span>
            </span>
          ),
        },
        {
          field: "redemption.discount",
          align: "right",
          cell: (r) => <span className="num">{formatMoney(r.discountAmount, locale)}</span>,
        },
        {
          field: "order.status",
          cell: (r) => <CodeLabel domain="orderStatus" code={r.order.status} locale={locale} />,
        },
        {
          field: "redemption.status",
          cell: (r) => <CodeLabel domain="promoRedemptionStatus" code={r.status} locale={locale} />,
        },
        { field: "redemption.createdAt", cell: (r) => formatDateTimeWib(r.createdAt) },
      ]}
    />
  );
}
