import { notFound } from "next/navigation";

import { BalanceTopUp } from "@/components/account/balance-topup";
import { Panel, SectionHeader } from "@/components/account/parts";
import { balanceHistory, currentBalance } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeShortWib, formatMoney } from "@/lib/format";

/** Saldo — ACC-05: saldo, isi saldo, mutasi ledger (tak bisa diubah). */
export default async function AccountBalancePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const rows = balanceHistory();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader as="h1" title={t("account.balance.title")} />

      <Panel labelledBy="bal-current">
        <h2 id="bal-current" className="text-[13px] leading-5 text-fog">
          {t("account.balance.current")}
        </h2>
        <p className="t-display mt-1">{formatMoney(currentBalance(), locale)}</p>
        <p className="mt-1 text-[13px] leading-5 text-fog">{t("account.balance.note")}</p>
      </Panel>

      <Panel labelledBy="bal-topup">
        <SectionHeader id="bal-topup" title={t("account.balance.topUpTitle")} />
        <BalanceTopUp locale={locale} />
      </Panel>

      <Panel labelledBy="bal-history">
        <SectionHeader id="bal-history" title={t("account.balance.historyTitle")} />
        <p className="-mt-2 mb-3 text-[13px] leading-5 text-fog">
          {t("account.balance.historyNote")}
        </p>
        <ul className="border-t border-steel">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center gap-4 border-b border-steel py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{t(`account.balance.type.${row.type}`)}</p>
                <p className="flex flex-wrap gap-x-3 text-[13px] leading-5 text-fog">
                  <span className="font-mono text-[12px]">{row.reference}</span>
                  <span>{formatDateTimeShortWib(row.createdAt, locale)}</span>
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className={cx("t-h3 num", row.amount > 0n ? "text-volt" : "text-bone")}>
                  {row.amount > 0n ? "+" : ""}
                  {formatMoney(row.amount, locale)}
                </p>
                <p className="text-[12px] leading-4 text-fog">
                  {t("account.balance.after", { amount: formatMoney(row.balanceAfter, locale) })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
