import { Wallet } from "lucide-react";
import { notFound } from "next/navigation";

import { Panel, SectionHeader } from "@/components/account/parts";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatMoney } from "@/lib/format";
import { requireUser } from "@/server/user-session";

/**
 * Saldo — ACC-05. Ledger saldo & isi saldo via gateway = Batch 07 → saldo 0 + "segera hadir".
 * Tidak ada tombol isi saldo palsu.
 */
export default async function AccountBalancePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  await requireUser(locale, `/${locale}/account/balance`);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader as="h1" title={t("account.balance.title")} />
      <Panel labelledBy="bal-current">
        <h2 id="bal-current" className="text-[13px] leading-5 text-fog">
          {t("account.balance.current")}
        </h2>
        <p className="t-display mt-1">{formatMoney(0n, locale)}</p>
        <p className="mt-1 text-[13px] leading-5 text-fog">{t("account.balance.note")}</p>
      </Panel>
      <Panel labelledBy="bal-history">
        <SectionHeader id="bal-history" title={t("account.balance.historyTitle")} />
        <EmptyState
          icon={Wallet}
          title={t("accountLive.soon")}
          description={t("accountLive.balanceSoon")}
        />
      </Panel>
    </div>
  );
}
