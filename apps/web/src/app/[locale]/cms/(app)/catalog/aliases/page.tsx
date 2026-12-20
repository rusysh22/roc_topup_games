import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { actorWith } from "@/server/cms-auth";
import { listSearchAliases } from "@/server/cms/content";

import { addAliasAction } from "./actions";
import { AliasManager } from "./alias-manager";

export default async function SearchAliasesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "catalog.manage");
  if (!actor) return <Forbidden locale={locale} />;

  const { aliases, games } = await listSearchAliases(actor);

  return (
    <AliasManager
      locale={locale}
      games={games}
      aliases={aliases}
      addAction={addAliasAction.bind(null, locale)}
    />
  );
}
