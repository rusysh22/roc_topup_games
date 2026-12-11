import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveBannerAction } from "../actions";
import { BannerForm } from "../banner-form";

export default async function NewBannerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!(await actorWith(locale, "promos.manage"))) return <Forbidden locale={locale} />;
  return (
    <BannerForm
      locale={locale}
      values={null}
      action={saveBannerAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/promotions/banners")}
    />
  );
}
