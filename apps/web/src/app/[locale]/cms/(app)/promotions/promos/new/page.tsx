import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { getPromoScopeChoices } from "@/server/cms/promos";

import { savePromoAction } from "../actions";
import { PromoForm } from "../promo-form";

export default async function NewPromoPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "promos.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const choices = await getPromoScopeChoices(actor);

  return (
    <PromoForm
      locale={locale}
      values={null}
      choices={choices}
      action={savePromoAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/promotions/promos")}
    />
  );
}
