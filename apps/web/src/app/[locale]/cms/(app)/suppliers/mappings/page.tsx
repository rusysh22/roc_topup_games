import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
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
    <main className="space-y-6 px-6 py-5 max-[600px]:px-3">
      <div className="border-b border-steel pb-4">
        <h1 className="t-h2">{t("cms.items.supplierMappings")}</h1>
        <p className="mt-1 text-[14px] text-fog">{t("cms.intro.supplierMappings")}</p>
      </div>

      <SkuSupplierForm
        locale={locale}
        skus={skus}
        suppliers={suppliers}
        action={saveSkuSupplierAction.bind(null, locale)}
      />

      {/* Tabel pemetaan SKU → Supplier */}
      <section className="border border-steel bg-carbon p-5">
        <h2 className="t-h3 mb-3">{t("cms.skuSuppliers.listTitle")}</h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-steel text-left text-fog">
                <th className="py-2 pr-3">{fieldLabel("skuSupplier.skuId", locale)}</th>
                <th className="py-2 pr-3">{fieldLabel("skuSupplier.supplierId", locale)}</th>
                <th className="py-2 pr-3">{fieldLabel("skuSupplier.supplierCode", locale)}</th>
                <th className="py-2 pr-3">{fieldLabel("skuSupplier.priority", locale)}</th>
                <th className="py-2 pr-3 text-right">
                  {fieldLabel("skuSupplier.costPrice", locale)}
                </th>
                <th className="py-2 pr-3">{fieldLabel("skuSupplier.syncedAt", locale)}</th>
                <th className="py-2">{fieldLabel("supplier.active", locale)}</th>
              </tr>
            </thead>
            <tbody>
              {mappings.rows.map((m) => (
                <tr key={`${m.skuId}-${m.supplierId}`} className="border-b border-steel">
                  <td className="py-2.5 pr-3">
                    <Link
                      href={localePath(locale, `/cms/catalog/skus/${m.sku.id}`)}
                      className="font-mono text-[12px] font-semibold hover:text-volt"
                    >
                      {m.sku.code}
                    </Link>
                    <div className="text-[12px] text-fog">
                      {m.sku.game.nameId} · {m.sku.nameId}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[12px]">{m.supplier.code}</td>
                  <td className="py-2.5 pr-3 font-mono text-[12px] text-fog">{m.supplierCode}</td>
                  <td className="num py-2.5 pr-3">#{m.priority}</td>
                  <td className="num py-2.5 pr-3 text-right font-medium">
                    {formatMoney(m.costPrice, locale)}
                  </td>
                  <td className="py-2.5 pr-3 text-[12px] text-fog">
                    {m.syncedAt ? formatDateTimeWib(m.syncedAt) : "–"}
                  </td>
                  <td className="py-2.5">
                    <CodeLabel domain="active" code={m.active ? "yes" : "no"} locale={locale} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Riwayat perubahan harga modal & guard rugi (10 §2.4) */}
      <section className="border border-steel bg-carbon p-5">
        <h2 className="t-h3 mb-3">{t("cms.skuSuppliers.costLogTitle")}</h2>
        {logs.length === 0 ? (
          <p className="text-[14px] text-fog">{t("cms.skuSuppliers.noCostLogs")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr className="border-b border-steel text-left text-fog">
                  <th className="py-2 pr-3">{fieldLabel("skuSupplier.skuId", locale)}</th>
                  <th className="py-2 pr-3">{fieldLabel("skuSupplier.supplierId", locale)}</th>
                  <th className="py-2 pr-3 text-right">{t("cms.skuSuppliers.oldCost")}</th>
                  <th className="py-2 pr-3 text-right">{t("cms.skuSuppliers.newCost")}</th>
                  <th className="py-2 pr-3">Guard</th>
                  <th className="py-2 text-right">{fieldLabel("order.createdAt", locale)}</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-b border-steel">
                    <td className="py-2.5 pr-3 font-mono text-[12px]">{l.sku.code}</td>
                    <td className="py-2.5 pr-3 font-mono text-[12px] text-fog">
                      {l.supplier.code}
                    </td>
                    <td className="num py-2.5 pr-3 text-right text-fog">
                      {formatMoney(l.oldCost, locale)}
                    </td>
                    <td className="num py-2.5 pr-3 text-right font-semibold">
                      {formatMoney(l.newCost, locale)}
                    </td>
                    <td className="py-2.5 pr-3">
                      {l.deactivatedByLossGuard ? (
                        <span className="border border-peach px-1.5 py-0.5 text-[11px] font-semibold text-peach">
                          LOSS_GUARD
                        </span>
                      ) : (
                        <span className="text-[12px] text-fog">OK</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right text-[12px] text-fog">
                      {formatDateTimeWib(l.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
