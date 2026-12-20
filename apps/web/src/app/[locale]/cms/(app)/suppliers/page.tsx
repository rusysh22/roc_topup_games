import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listActiveAdminAlerts, listCmsSuppliers } from "@/server/cms/suppliers";

import { bulkToggleSuppliersAction, resolveAlertAction, syncSuppliersAction } from "./actions";
import { SupplierAlertsBar } from "./supplier-alerts";

const BASE = "/cms/suppliers";

export default async function SuppliersPage({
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
  const [result, alerts] = await Promise.all([
    listCmsSuppliers(actor, lp),
    listActiveAdminAlerts(actor),
  ]);

  return (
    <div>
      <SupplierAlertsBar
        locale={locale}
        onSync={syncSuppliersAction.bind(null, locale)}
        onResolve={async (alertId) => {
          "use server";
          await resolveAlertAction(alertId, locale);
        }}
        alerts={alerts.map((a) => ({
          id: a.id,
          type: a.type,
          severity: a.severity,
          title: a.title,
          message: a.message,
          createdAt: a.createdAt.toISOString(),
        }))}
      />
      <ListPage
        locale={locale}
        title={t("cms.items.suppliersList")}
        intro={t("cms.intro.suppliersList")}
        basePath={localePath(locale, BASE)}
        params={lp}
        result={result}
        newHref={localePath(locale, `${BASE}/new`)}
        exportHref={`/api/cms/export/suppliers?locale=${locale}`}
        rowKey={(r) => r.id}
        rowLabel={(r) => r.name}
        rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
        facets={[
          { key: "active", field: "supplier.active", options: codeOptions("active", locale) },
        ]}
        bulkActions={[
          {
            id: "activate",
            label: t("cms.bulk.activate"),
            action: bulkToggleSuppliersAction.bind(null, true),
          },
          {
            id: "deactivate",
            label: t("cms.bulk.deactivate"),
            action: bulkToggleSuppliersAction.bind(null, false),
            danger: true,
          },
        ]}
        columns={[
          {
            field: "supplier.code",
            cell: (r) => <span className="font-mono text-[13px]">{r.code}</span>,
          },
          { field: "supplier.name", cell: (r) => r.name },
          {
            field: "supplier.adapter",
            cell: (r) => <span className="font-mono text-[12px] text-fog">{r.adapter}</span>,
          },
          {
            field: "supplier.balance",
            align: "right",
            cell: (r) => {
              const low = r.lowBalanceThreshold > 0n && r.balance < r.lowBalanceThreshold;
              return (
                <span className={low ? "num font-semibold text-peach" : "num"}>
                  {formatMoney(r.balance, locale)}
                </span>
              );
            },
          },
          {
            field: "supplier.lowBalanceThreshold",
            align: "right",
            cell: (r) => (
              <span className="num text-fog">{formatMoney(r.lowBalanceThreshold, locale)}</span>
            ),
          },
          {
            field: "supplier.skusCount",
            align: "right",
            cell: (r) => (
              <span className="num text-fog">{formatInteger(r._count.skus, locale)}</span>
            ),
          },
          {
            field: "supplier.active",
            cell: (r) => (
              <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />
            ),
          },
        ]}
      />
    </div>
  );
}
