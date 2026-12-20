import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveBlacklistAction } from "../actions";
import { BlacklistForm } from "../blacklist-form";

export default async function NewBlacklistPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "fraud.manage");
  if (!actor) return <Forbidden locale={locale} />;

  return (
    <BlacklistForm
      locale={locale}
      values={null}
      action={saveBlacklistAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/customers/blacklist")}
    />
  );
}
