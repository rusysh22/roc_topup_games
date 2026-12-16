import { ChevronRight, ReceiptText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Panel, SectionHeader, Thumb } from "@/components/account/parts";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { listSavedIds } from "@/server/account/game-ids";
import { requireUser } from "@/server/user-session";

/**
 * Ringkasan akun — ACC-02 dari data asli. Saldo & poin belum punya ledger (Batch 07) →
 * tampil 0 dengan keterangan "segera hadir", bukan angka contoh. Pesanan: kosong sampai
 * order engine (Batch 05). ID tersimpan: nyata (ACC-04).
 */
export default async function AccountOverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const { user } = await requireUser(locale, `/${locale}/account`);
  const ids = (await listSavedIds(user.id)).slice(0, 3);
  const firstName = user.name.split(" ")[0] || user.name;
  const seeAll = (path: string, label: string) => (
    <Link
      href={localePath(locale, path)}
      className="inline-flex items-center gap-1 text-[14px] font-medium text-fog transition-colors duration-[140ms] hover:text-volt"
    >
      {label}
      <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
    </Link>
  );

  return (
    <div className="flex flex-col gap-6">
      <h1 className="t-h1">{t("account.hello", { name: firstName })}</h1>

      <div className="grid gap-4 min-[721px]:grid-cols-3">
        <Panel labelledBy="ov-balance" innerClassName="flex h-full flex-col">
          <h2 id="ov-balance" className="text-[13px] leading-5 text-fog">
            {t("account.overview.balance")}
          </h2>
          <p className="t-num-xl mt-1">{formatMoney(0n, locale)}</p>
          <p className="mt-auto pt-4 text-[13px] leading-5 text-fog">
            {t("accountLive.balanceSoon")}
          </p>
        </Panel>

        <Panel labelledBy="ov-points" innerClassName="flex h-full flex-col">
          <h2 id="ov-points" className="text-[13px] leading-5 text-fog">
            {t("account.overview.points")}
          </h2>
          <p className="t-num-xl mt-1">{formatInteger(0, locale)}</p>
          <p className="mt-auto pt-4 text-[13px] leading-5 text-fog">
            {t("accountLive.pointsSoon")}
          </p>
        </Panel>

        <Panel labelledBy="ov-tier" innerClassName="flex h-full flex-col">
          <h2 id="ov-tier" className="text-[13px] leading-5 text-fog">
            {t("account.tier.label")}
          </h2>
          <p className="t-num-xl mt-1 text-volt">{t(`account.tier.${user.tier}`)}</p>
          <p className="mt-auto pt-4 text-[13px] leading-5 text-fog">
            {t("accountLive.resellerSoon")}
          </p>
        </Panel>
      </div>

      <Panel labelledBy="ov-orders">
        <SectionHeader
          id="ov-orders"
          title={t("account.overview.recentOrders")}
          action={seeAll("/account/orders", t("account.overview.seeAll"))}
        />
        <EmptyState
          icon={ReceiptText}
          title={t("accountLive.ordersEmptyTitle")}
          description={t("accountLive.ordersEmptyMessage")}
          action={
            <ButtonLink href={localePath(locale)} variant="secondary" size="sm">
              {t("accountLive.browseGames")}
            </ButtonLink>
          }
        />
      </Panel>

      <Panel labelledBy="ov-ids">
        <SectionHeader
          id="ov-ids"
          title={t("account.overview.savedIds")}
          action={seeAll("/account/game-ids", t("account.overview.manage"))}
        />
        {ids.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-fog">{t("account.gameIds.emptyMessage")}</p>
            <ButtonLink href={localePath(locale, "/account/game-ids")} size="sm">
              {t("accountLive.idsEmptyCta")}
            </ButtonLink>
          </div>
        ) : (
          <ul className="grid gap-3 min-[721px]:grid-cols-3">
            {ids.map((entry) => (
              <li key={entry.id}>
                <Link
                  href={localePath(locale, `/topup/${entry.game.slug}`)}
                  className="flex items-center gap-3 border border-steel p-3 transition-colors duration-[140ms] hover:border-bone"
                >
                  <Thumb initials={entry.game.initials} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{entry.label}</span>
                    <span className="block truncate text-[13px] leading-5 text-fog">
                      {entry.game.name[locale]}
                      {entry.nickname ? ` · ${entry.nickname}` : ""}
                    </span>
                  </span>
                  <ChevronRight
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="text-fog"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
