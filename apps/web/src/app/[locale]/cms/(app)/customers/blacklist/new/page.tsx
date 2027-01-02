import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveBlacklistAction } from "../actions";
import { BlacklistForm } from "../blacklist-form";

export default async function NewBlacklistPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ ip?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "fraud.manage");
  if (!actor) return <Forbidden locale={locale} />;

  const { ip } = await searchParams;

  return (
    <BlacklistForm
      locale={locale}
      values={null}
      initial={typeof ip === "string" && ip ? { kind: "IP", value: ip.slice(0, 64) } : undefined}
      action={saveBlacklistAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/customers/blacklist")}
    />
  );
}
