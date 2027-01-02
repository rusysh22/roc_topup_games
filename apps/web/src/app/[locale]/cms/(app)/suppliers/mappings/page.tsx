import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { DataTable } from "@/components/cms/data-table";
import { Forbidden } from "@/components/cms/forbidden";
import { CmsPage, PageHeader, Panel } from "@/components/cms/page";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { fieldLabel } from "@/i18n/fields";
import { readListParams } from "@/lib/cms-url";
import { formatDateTimeWib, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import {
  listCmsSkuSuppliers,
  listCostChangeLogs,
  listSkuOptionsForMapping,
  listSupplierOptions,
} from "@/server/cms/suppliers";
import Link from "next/link";

import { saveSkuSupplierAction } from "./actions";
import { SkuSupplierForm } from "./mapping-form";

export default async function SupplierMappingsPage({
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

  const [mappings, logs, skus, suppliers] = await Promise.all([
    listCmsSkuSuppliers(actor, lp),
    listCostChangeLogs(actor, 30),
    listSkuOptionsForMapping(actor),
    listSupplierOptions(actor),
  ]);

  return (
    <CmsPage className="space-y-4">
      <PageHeader title={t("cms.items.supplierMappings")} intro={t("cms.intro.supplierMappings")} />

      <SkuSupplierForm
        locale={locale}
        skus={skus}
        suppliers={suppliers}
        action={saveSkuSupplierAction.bind(null, locale)}
      />

      <Panel title={t("cms.skuSuppliers.listTitle")}>
        <DataTable
          label={t("cms.skuSuppliers.listTitle")}
          className="max-h-[70dvh]"
          rows={mappings.rows}
          rowKey={(m) => `${m.skuId}-${m.supplierId}`}
          empty={t("cms.list.emptyTitle")}
          columns={[
            {
              key: "sku",
              label: fieldLabel("skuSupplier.skuId", locale),
              wrap: true,
              cell: (m) => (
                <>
                  <Link
                    href={localePath(locale, `/cms/catalog/skus/${m.sku.id}`)}
                    className="font-mono text-[13px] font-semibold hover:text-volt"
                  >
                    {m.sku.code}
                  </Link>
                  <div className="text-[12px] text-fog">
                    {m.sku.game.nameId} · {m.sku.nameId}
                  </div>
                </>
              ),
            },
            {
              key: "supplier",
              label: fieldLabel("skuSupplier.supplierId", locale),
              cell: (m) => <span className="font-mono text-[12px]">{m.supplier.code}</span>,
            },
            {
              key: "code",
              label: fieldLabel("skuSupplier.supplierCode", locale),
              cell: (m) => <span className="font-mono text-[12px] text-fog">{m.supplierCode}</span>,
            },
            {
              key: "priority",
              label: fieldLabel("skuSupplier.priority", locale),
              align: "right",
              cell: (m) => m.priority,
            },
            {
              key: "cost",
              label: fieldLabel("skuSupplier.costPrice", locale),
              align: "right",
              cell: (m) => <span className="font-medium">{formatMoney(m.costPrice, locale)}</span>,
            },
            {
              key: "synced",
              label: fieldLabel("skuSupplier.syncedAt", locale),
              cell: (m) => (
                <span className="text-fog">{m.syncedAt ? formatDateTimeWib(m.syncedAt) : "–"}</span>
              ),
            },
            {
              key: "active",
              label: fieldLabel("supplier.active", locale),
              cell: (m) => (
                <CodeLabel domain="active" code={m.active ? "yes" : "no"} locale={locale} />
              ),
            },
          ]}
        />
      </Panel>

      {/* Riwayat perubahan harga modal & guard rugi (10 §2.4) */}
      <Panel title={t("cms.skuSuppliers.costLogTitle")}>
        <DataTable
          label={t("cms.skuSuppliers.costLogTitle")}
          rows={logs}
          rowKey={(l) => l.id}
          empty={t("cms.skuSuppliers.noCostLogs")}
          columns={[
            {
              key: "sku",
              label: fieldLabel("skuSupplier.skuId", locale),
              cell: (l) => <span className="font-mono text-[13px]">{l.sku.code}</span>,
            },
            {
              key: "supplier",
              label: fieldLabel("skuSupplier.supplierId", locale),
              cell: (l) => (
                <span className="font-mono text-[12px] text-fog">{l.supplier.code}</span>
              ),
            },
            {
              key: "old",
              label: t("cms.skuSuppliers.oldCost"),
              align: "right",
              cell: (l) => <span className="text-fog">{formatMoney(l.oldCost, locale)}</span>,
            },
            {
              key: "new",
              label: t("cms.skuSuppliers.newCost"),
              align: "right",
              cell: (l) => <span className="font-semibold">{formatMoney(l.newCost, locale)}</span>,
            },
            {
              key: "guard",
              label: t("cms.skuSuppliers.lossGuard"),
              cell: (l) => (
                <span
                  className={l.deactivatedByLossGuard ? "font-semibold text-peach" : "text-fog"}
                >
                  {t(
                    l.deactivatedByLossGuard
                      ? "cms.skuSuppliers.lossGuardHit"
                      : "cms.skuSuppliers.lossGuardSafe",
                  )}
                </span>
              ),
            },
            {
              key: "time",
              label: fieldLabel("order.createdAt", locale),
              cell: (l) => <span className="text-fog">{formatDateTimeWib(l.createdAt)}</span>,
            },
          ]}
        />
      </Panel>
    </CmsPage>
  );
}
