import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DemoActionButton } from "@/components/account/demo-action";
import { OrderRow, Panel, SectionHeader, Thumb } from "@/components/account/parts";
import { ButtonLink } from "@/components/ui/button";
import {
  DEMO_GAME_IDS,
  DEMO_ORDERS,
  DEMO_POINTS_EXPIRING,
  DEMO_USER,
  currentBalance,
  currentPoints,
} from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatDateWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";

/** Ringkasan akun — ACC-02: saldo, poin, tier, 5 pesanan terakhir (+ ID tersimpan, ACC-04). */
export default async function AccountOverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const firstName = DEMO_USER.name.split(" ")[0] ?? DEMO_USER.name;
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
          <p className="t-num-xl mt-1">{formatMoney(currentBalance(), locale)}</p>
          <div className="mt-auto pt-4">
            <ButtonLink
              href={localePath(locale, "/account/balance")}
              size="sm"
              icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
            >
              {t("account.overview.topUp")}
            </ButtonLink>
          </div>
        </Panel>

        <Panel labelledBy="ov-points" innerClassName="flex h-full flex-col">
          <h2 id="ov-points" className="text-[13px] leading-5 text-fog">
            {t("account.overview.points")}
          </h2>
          <p className="t-num-xl mt-1">{formatInteger(currentPoints(), locale)}</p>
          <p className="text-[13px] leading-5 text-peach">
            {t("account.overview.pointsExpiring", {
              points: formatInteger(DEMO_POINTS_EXPIRING.points, locale),
              date: formatDateWib(DEMO_POINTS_EXPIRING.date, locale),
            })}
          </p>
          <div className="mt-auto pt-4">
            <ButtonLink href={localePath(locale, "/account/points")} variant="secondary" size="sm">
              {t("account.overview.redeem")}
            </ButtonLink>
          </div>
        </Panel>

        <Panel labelledBy="ov-tier" innerClassName="flex h-full flex-col">
          <h2 id="ov-tier" className="text-[13px] leading-5 text-fog">
            {t("account.tier.label")}
          </h2>
          <p className="t-num-xl mt-1 text-volt">{t(`account.tier.${DEMO_USER.tier}`)}</p>
          <p className="text-[13px] leading-5 text-fog">{t("account.tier.memberHint")}</p>
          <div className="mt-auto pt-4">
            <DemoActionButton locale={locale}>{t("account.tier.upgrade")}</DemoActionButton>
          </div>
        </Panel>
      </div>

      <Panel labelledBy="ov-orders">
        <SectionHeader
          id="ov-orders"
          title={t("account.overview.recentOrders")}
          action={seeAll("/account/orders", t("account.overview.seeAll"))}
        />
        <ul>
          {DEMO_ORDERS.slice(0, 5).map((order) => (
            <OrderRow key={order.invoice} order={order} locale={locale} />
          ))}
        </ul>
      </Panel>

      <Panel labelledBy="ov-ids">
        <SectionHeader
          id="ov-ids"
          title={t("account.overview.savedIds")}
          action={seeAll("/account/game-ids", t("account.overview.manage"))}
        />
        <ul className="grid gap-3 min-[721px]:grid-cols-3">
          {DEMO_GAME_IDS.slice(0, 3).map((entry) => (
            <li key={entry.id} className="flex items-center gap-3 border border-steel p-3">
              <Thumb initials={entry.initials} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{entry.label}</p>
                <p className="truncate text-[13px] leading-5 text-fog">
                  {entry.game} · {entry.nickname}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <DemoActionButton locale={locale} variant="primary">
            {t("account.overview.quickTopUp")}
          </DemoActionButton>
        </div>
      </Panel>
    </div>
  );
}
