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
import { listPromoCodes } from "@/server/cms/promos";
import { actorWith } from "@/server/cms-auth";

const BASE = "/cms/promotions/promos";

export default async function PromosPage({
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
  const result = await listPromoCodes(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.promosList")}
      intro={t("cms.intro.promosList")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      exportHref={`/api/cms/export/promos?locale=${locale}`}
      newHref={localePath(locale, `${BASE}/new`)}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.code}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        { key: "active", field: "promoCode.active", options: codeOptions("active", locale) },
      ]}
      columns={[
        {
          field: "promoCode.code",
          cell: (r) => <span className="font-mono font-bold text-volt">{r.code}</span>,
        },
        {
          field: "promoCode.type",
          cell: (r) => <CodeLabel domain="promoType" code={r.type} locale={locale} />,
        },
        {
          field: "promoCode.value",
          align: "right",
          cell: (r) =>
            r.type === "PERCENT" ? `${Number(r.value) / 100}%` : formatMoney(r.value, locale),
        },
        {
          field: "promoCode.quotaUsed",
          align: "right",
          cell: (r) =>
            r.quotaTotal > 0
              ? `${formatInteger(r.quotaUsed, locale)} / ${formatInteger(r.quotaTotal, locale)}`
              : formatInteger(r.quotaUsed, locale),
        },
        {
          field: "promoCode.endsAt",
          cell: (r) => (r.endsAt ? formatDateTimeWib(r.endsAt) : "—"),
        },
        {
          field: "promoCode.active",
          cell: (r) => <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />,
        },
      ]}
    />
  );
}
