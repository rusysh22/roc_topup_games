import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { bpToPct } from "@/lib/percent";
import { actorWith } from "@/server/cms-auth";
import { getStoreSettings } from "@/server/settings";

import { saveStoreSettingsAction } from "./actions";
import { StoreSettingsForm } from "./store-settings-form";

export default async function CmsStoreSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "cms.users.manage");
  if (!actor) return <Forbidden locale={locale} />;

  const settings = await getStoreSettings();

  return (
    <StoreSettingsForm
      locale={locale}
      action={saveStoreSettingsAction.bind(null, locale)}
      values={{
        resellerMode: settings.resellerMode,
        resellerActivationFee: settings.resellerActivationFee.toString(),
        csRefundThreshold: settings.csRefundThreshold.toString(),
        autoRefundFailed: settings.autoRefundFailed,
        pointsEarnEnabled: settings.pointsEarnEnabled,
        pointsRedeemMaxPct: bpToPct(settings.pointsRedeemMaxBp, locale),
        fraudNewAccountThreshold: settings.fraudNewAccountThreshold.toString(),
        homeTrustMinTransactions: settings.homeTrustMinTransactions,
        storeEffect: settings.storeEffect,
        storeEffectUntil: settings.storeEffectUntil,
        storeFont: settings.storeFont,
      }}
    />
  );
}
