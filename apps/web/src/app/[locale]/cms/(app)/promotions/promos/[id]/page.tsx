import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { toWibInputValue } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getPromoCode, getPromoScopeChoices } from "@/server/cms/promos";
import { db } from "@/server/db";
import { readPromoScope } from "@/server/promo/promo";
import { mediaUrl } from "@/server/storage";

import { savePromoAction } from "../actions";
import { PromoForm } from "../promo-form";

const BASE = "/cms/promotions/promos";

export default async function PromoDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "promos.manage");
  if (!actor) return <Forbidden locale={locale} />;

  const row = await getPromoCode(actor, id);
  if (!row) notFound();

  const [choices, history, ids] = await Promise.all([
    getPromoScopeChoices(actor),
    recordHistory(actor, "PromoCode", id),
    db.promoCode.findMany({ select: { id: true }, orderBy: [{ createdAt: "desc" }] }),
  ]);

  const scope = readPromoScope(row.scope);

  return (
    <PromoForm
      locale={locale}
      values={{
        code: row.code,
        descriptionId: row.descriptionId,
        descriptionEn: row.descriptionEn,
        type: row.type,
        value: row.value.toString(),
        maxDiscount: row.maxDiscount.toString(),
        minSubtotal: row.minSubtotal.toString(),
        quotaTotal: row.quotaTotal,
        quotaPerUser: row.quotaPerUser,
        startsAt: toWibInputValue(row.startsAt),
        endsAt: toWibInputValue(row.endsAt),
        isPublic: row.isPublic,
        newUserOnly: row.newUserOnly,
        allowWithFlashSale: row.allowWithFlashSale,
        showStock: row.showStock,
        showCountdown: row.showCountdown,
        active: row.active,
        scopeCategoryIds: scope.categoryIds ?? [],
        scopeGameIds: scope.gameIds ?? [],
        scopeMethodCodes: scope.methodCodes ?? [],
        scopeTiers: scope.tiers ?? [],
      }}
      imageUrl={mediaUrl(row.imageKey)}
      choices={choices}
      action={savePromoAction.bind(null, id, locale)}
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
