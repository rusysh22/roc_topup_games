import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { formatMoney, toWibInputValue } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listSkusForFlashSaleWizard } from "@/server/cms/promos";

import { createFlashSaleAction } from "../actions";
import { FlashSaleWizard } from "./flash-wizard";

export default async function NewFlashSalePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "promos.manage");
  if (!actor) return <Forbidden locale={locale} />;

  const skus = await listSkusForFlashSaleWizard(actor);
  const now = new Date();
  const end = new Date(now.getTime() + 6 * 3600_000);

  return (
    <FlashSaleWizard
      locale={locale}
      skuOptions={skus.map((s) => {
        const normal = s.prices[0]?.price ?? 0n;
        return {
          value: s.id,
          label: `${s.game.nameId} — ${s.nameId} (${formatMoney(normal, locale)})`,
          normalPrice: normal.toString(),
        };
      })}
      defaultStartsAt={toWibInputValue(now)}
      defaultEndsAt={toWibInputValue(end)}
      action={createFlashSaleAction.bind(null, locale)}
      backHref={localePath(locale, "/cms/promotions/flash-sales")}
    />
  );
}
