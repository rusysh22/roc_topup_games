import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveGameAction } from "../actions";
import { GameForm } from "../game-form";
import { gameFormOptions } from "../options";

export default async function NewGamePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!(await actorWith(locale, "catalog.manage"))) return <Forbidden locale={locale} />;
  const options = await gameFormOptions();
  return (
    <GameForm
      locale={locale}
      values={null}
      {...options}
      action={saveGameAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/catalog/games")}
    />
  );
}
