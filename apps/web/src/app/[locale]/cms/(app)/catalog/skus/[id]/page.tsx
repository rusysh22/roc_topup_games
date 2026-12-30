import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { TIERS } from "@/server/catalog/pricing";
import { getSku } from "@/server/catalog/skus";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";
import { mediaUrl } from "@/server/storage";

import { saveSkuAction } from "../actions";
import { skuFormOptions } from "../options";
import { emptySku, type SkuValues } from "../sku-values";
import { SkuForm } from "../sku-form";

const BASE = "/cms/catalog/skus";

export default async function SkuPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "catalog.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const sku = await getSku(actor, id);
  if (!sku) notFound();
  const [history, ids, options] = await Promise.all([
    recordHistory(actor, "Sku", id),
    db.sku.findMany({
      select: { id: true },
      orderBy: [{ game: { nameId: "asc" } }, { sortOrder: "asc" }, { baseQty: "asc" }],
    }),
    skuFormOptions(),
  ]);

  const primary = sku.suppliers.find((s) => s.active);
  const defaults = emptySku(sku.gameId);
  const values: SkuValues = {
    code: sku.code,
    gameId: sku.gameId,
    groupId: sku.groupId,
    nameId: sku.nameId,
    nameEn: sku.nameEn,
    iconImageUrl: mediaUrl(sku.iconKey),
    baseQty: sku.baseQty,
    bonusQty: sku.bonusQty,
    deliveryType: sku.deliveryType,
    bestSeller: sku.bestSeller,
    tagId: sku.tagId,
    tagEn: sku.tagEn,
    active: sku.active,
    weeklyLimit: sku.weeklyLimit,
    allowBelowCost: sku.allowBelowCost,
    pricingMode: sku.pricingMode,
    roundTo: sku.roundTo,
    sortOrder: sku.sortOrder,
    supplierId: primary?.supplierId ?? null,
    supplierCode: primary?.supplierCode ?? "",
    costPrice: primary?.costPrice ?? null,
    tiers: TIERS.map((tier, i) => {
      const p = sku.prices.find((x) => x.tier === tier);
      return p
        ? { tier, price: p.price, markupBp: p.markupBp, markupFlat: p.markupFlat }
        : defaults.tiers[i]!;
    }),
  };

  return (
    <SkuForm
      locale={locale}
      values={values}
      inactiveReason={sku.inactiveReason}
      options={options}
      action={saveSkuAction.bind(null, id, locale)}
      backHref={localePath(locale, BASE)}
      pager={neighbors(
        ids.map((r) => r.id),
        id,
        locale,
        BASE,
      )}
      history={<RecordHistory locale={locale} rows={history} />}
    />
  );
}
