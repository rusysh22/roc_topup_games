import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { actorWith } from "@/server/cms-auth";
import { getStoreContentConfig } from "@/server/content/service";

import { saveContentSettingsAction } from "./actions";
import { ContentSettingsForm } from "./content-settings-form";

export default async function CmsContentSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "content.manage");
  if (!actor) return <Forbidden locale={locale} />;

  const values = await getStoreContentConfig();

  return (
    <ContentSettingsForm
      locale={locale}
      values={values}
      action={saveContentSettingsAction.bind(null, locale)}
    />
  );
}
