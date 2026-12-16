import { Coins } from "lucide-react";
import { notFound } from "next/navigation";

import { Panel, SectionHeader } from "@/components/account/parts";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatInteger } from "@/lib/format";
import { requireUser } from "@/server/user-session";

/** Poin — ACC-06. Ledger poin & aturan (OI-08) = Batch 07 → 0 + "segera hadir". */
export default async function AccountPointsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  await requireUser(locale, `/${locale}/account/points`);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader as="h1" title={t("account.points.title")} />
      <Panel labelledBy="pts-current">
        <h2 id="pts-current" className="text-[13px] leading-5 text-fog">
          {t("account.points.current")}
        </h2>
        <p className="t-display mt-1">{formatInteger(0, locale)}</p>
        <p className="mt-1 text-[13px] leading-5 text-fog">{t("account.points.note")}</p>
      </Panel>
      <Panel labelledBy="pts-history">
        <SectionHeader id="pts-history" title={t("account.points.historyTitle")} />
        <EmptyState
          icon={Coins}
          title={t("accountLive.soon")}
          description={t("accountLive.pointsSoon")}
        />
      </Panel>
    </div>
  );
}
