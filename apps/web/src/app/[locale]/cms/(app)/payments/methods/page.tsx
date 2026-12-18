import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listCmsPaymentMethods } from "@/server/cms/payment-methods";

import { bulkTogglePaymentMethodsAction } from "./actions";

const BASE = "/cms/payments/methods";

export default async function PaymentMethodsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "suppliers.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listCmsPaymentMethods(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.paymentMethods")}
      intro={t("cms.intro.paymentMethods")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      newHref={localePath(locale, `${BASE}/new`)}
      exportHref={`/api/cms/export/paymentMethods?locale=${locale}`}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.nameId}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        {
          key: "group",
          field: "paymentMethod.group",
          options: codeOptions("paymentGroup", locale),
        },
        {
          key: "feePaidBy",
          field: "paymentMethod.feePaidBy",
          options: codeOptions("feePaidBy", locale),
        },
        { key: "active", field: "paymentMethod.active", options: codeOptions("active", locale) },
      ]}
      groupBy={[
        {
          key: "group",
          field: "paymentMethod.group",
          get: (r) => ({
            key: r.group,
            label: <CodeLabel domain="paymentGroup" code={r.group} locale={locale} />,
          }),
        },
      ]}
      bulkActions={[
        {
          id: "activate",
          label: t("cms.bulk.activate"),
          action: bulkTogglePaymentMethodsAction.bind(null, true),
        },
        {
          id: "deactivate",
          label: t("cms.bulk.deactivate"),
          action: bulkTogglePaymentMethodsAction.bind(null, false),
          danger: true,
        },
      ]}
      columns={[
        { field: "paymentMethod.name", cell: (r) => r.nameId },
        {
          field: "paymentMethod.code",
          cell: (r) => <span className="font-mono text-[13px] text-fog">{r.code}</span>,
        },
        {
          field: "paymentMethod.group",
          cell: (r) => <CodeLabel domain="paymentGroup" code={r.group} locale={locale} />,
        },
        {
          field: "paymentMethod.gateway",
          cell: (r) => <span className="font-mono text-[13px] text-fog">{r.gateway}</span>,
        },
        {
          field: "paymentMethod.feeFlat",
          align: "right",
          cell: (r) => (
            <span className="num">
              {formatMoney(r.feeFlat, locale)}
              {r.feeBp > 0 ? ` + ${(r.feeBp / 100).toFixed(2).replace(/\.00$/, "")}%` : ""}
            </span>
          ),
        },
        {
          field: "paymentMethod.feePaidBy",
          cell: (r) => <CodeLabel domain="feePaidBy" code={r.feePaidBy} locale={locale} />,
        },
        {
          field: "paymentMethod.active",
          cell: (r) => <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />,
        },
      ]}
    />
  );
}
