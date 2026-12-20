import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveAnnouncementAction } from "../actions";
import { AnnouncementForm } from "../announcement-form";

export default async function NewAnnouncementPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "promos.manage");
  if (!actor) return <Forbidden locale={locale} />;

  return (
    <AnnouncementForm
      locale={locale}
      values={null}
      action={saveAnnouncementAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/promotions/announcements")}
    />
  );
}
