import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { Tag } from "@/components/ui/tag";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listCmsCustomers } from "@/server/cms/customers";

const BASE = "/cms/customers";

export default async function CmsCustomersPage({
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
  const result = await listCmsCustomers(actor, lp);
  const basePath = localePath(locale, BASE);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.customersList")}
      intro={t("cms.intro.customersList")}
      basePath={basePath}
      params={lp}
      result={result}
      summary={
        <p data-testid="customers-total-points" className="text-[14px]">
          <span className="text-fog">{t("cms.customer.totalPoints")}</span>{" "}
          <span className="num font-bold">{formatInteger(result.totalPoints, locale)}</span>
        </p>
      }
      exportHref={`/api/cms/export/customers?locale=${locale}`}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.name || r.email}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        {
          key: "tier",
          field: "customer.tier",
          options: codeOptions("priceTier", locale),
        },
      ]}
      columns={[
        {
          field: "customer.name",
          cell: (r) => <span className="font-medium">{r.name || "–"}</span>,
        },
        {
          field: "customer.email",
          cell: (r) => <span className="font-mono text-[13px] text-fog">{r.email}</span>,
        },
        {
          field: "customer.tier",
          cell: (r) => (
            <span className="inline-flex items-center gap-2">
              <CodeLabel domain="priceTier" code={r.tier} locale={locale} />
              {r.internal ? <Tag tone="fog">{t("cms.customer.internal")}</Tag> : null}
            </span>
          ),
        },
        {
          field: "customer.balance",
          align: "right",
          cell: (r) => <span className="num">{formatMoney(r.balance, locale)}</span>,
        },
        {
          field: "customer.points",
          align: "right",
          cell: (r) => <span className="num">{formatInteger(r.pointBalance, locale)}</span>,
        },
        {
          field: "customer.orders",
          align: "right",
          cell: (r) => <span className="num text-fog">{r.orderCount}</span>,
        },
      ]}
    />
  );
}
