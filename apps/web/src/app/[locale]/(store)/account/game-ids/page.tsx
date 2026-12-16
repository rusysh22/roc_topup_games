import { notFound } from "next/navigation";

import { Panel, SectionHeader } from "@/components/account/parts";
import { SavedIds } from "@/components/account/saved-ids";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { listSaveableGames, listSavedIds, MAX_GAME_IDS } from "@/server/account/game-ids";
import { requireUser } from "@/server/user-session";

/** ID game tersimpan — ACC-04: CRUD nyata, maks 20, hanya milik pengguna ini. */
export default async function AccountGameIdsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const { user } = await requireUser(locale, `/${locale}/account/game-ids`);
  const [ids, games] = await Promise.all([listSavedIds(user.id), listSaveableGames()]);

  return (
    <div>
      <SectionHeader as="h1" title={t("account.gameIds.title")} />
      <p className="-mt-1 mb-4 text-fog">{t("account.gameIds.note", { max: MAX_GAME_IDS })}</p>
      <Panel>
        <SavedIds locale={locale} ids={ids} games={games} max={MAX_GAME_IDS} />
      </Panel>
    </div>
  );
}
