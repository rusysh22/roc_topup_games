import { notFound } from "next/navigation";

import { Panel, SectionHeader } from "@/components/account/parts";
import { SavedIds } from "@/components/account/saved-ids";
import { MAX_GAME_IDS } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";

/** ID game tersimpan — ACC-04. */
export default async function AccountGameIdsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);

  return (
    <div>
      <SectionHeader as="h1" title={t("account.gameIds.title")} />
      <p className="-mt-1 mb-4 text-fog">{t("account.gameIds.note", { max: MAX_GAME_IDS })}</p>
      <Panel>
        <SavedIds locale={locale} />
      </Panel>
    </div>
  );
}
