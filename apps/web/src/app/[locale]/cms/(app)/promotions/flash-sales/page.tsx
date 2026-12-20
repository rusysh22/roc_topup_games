import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatDateTimeWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listFlashSales } from "@/server/cms/promos";

import { FlashToggle } from "./flash-toggle";

const BASE = "/cms/promotions/flash-sales";

export default async function FlashSalesPage({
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
  const result = await listFlashSales(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.flashSales")}
      intro={t("cms.intro.flashSales")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      exportHref={`/api/cms/export/flashSales?locale=${locale}`}
      newHref={localePath(locale, `${BASE}/new`)}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.title}
      rowHref={() => localePath(locale, BASE)}
      facets={[
        { key: "active", field: "flashSale.active", options: codeOptions("active", locale) },
      ]}
      columns={[
        { field: "flashSale.title", cell: (r) => <span className="font-semibold">{r.title}</span> },
        {
          field: "flashSale.skuId",
          cell: (r) => (
            <span className="text-[13px] text-fog">
              {r.sku.game.nameId} — <b className="text-bone">{r.sku.nameId}</b>
            </span>
          ),
        },
        {
          field: "flashSale.price",
          align: "right",
          cell: (r) => <span className="num text-peach">{formatMoney(r.price, locale)}</span>,
        },
        {
          field: "flashSale.sold",
          align: "right",
          cell: (r) => (
            <span className="num">
              {formatInteger(r.sold, locale)} / {formatInteger(r.quota, locale)}
            </span>
          ),
        },
        {
          field: "flashSale.endsAt",
          cell: (r) => formatDateTimeWib(r.endsAt),
        },
        {
          field: "flashSale.active",
          cell: (r) => (
            <div className="flex items-center gap-2">
              <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />
              <FlashToggle locale={locale} id={r.id} active={r.active} />
            </div>
          ),
        },
      ]}
    />
  );
}
