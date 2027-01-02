import { Bell, ChevronRight, Coins, Crown, ReceiptText, Wallet } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { NotificationList } from "@/components/account/notification-list";
import { StatStrip } from "@/components/account/order-summary-panels";
import { IconTile, OrderRow, Panel, SectionHeader, Thumb } from "@/components/account/parts";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatDateTimeShortWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { listSavedIds } from "@/server/account/game-ids";
import { getAccountTotals, listUserOrders } from "@/server/account/orders";
import { db } from "@/server/db";
import { listUserNotifications } from "@/server/notifications/service";
import { getAvailablePoints } from "@/server/points/ledger";
import { requireUser } from "@/server/user-session";
import { getWalletBalance } from "@/server/wallet/ledger";

import { markNotificationsReadAction } from "../actions";
import { contentLocale } from "@/i18n/config";
import { RESELLER_ENABLED } from "@/lib/features";

export default async function AccountOverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const { user } = await requireUser(locale, `/${locale}/account`);

  const [dbUser, ids, balance, points, recentOrders, notifications, totals] = await Promise.all([
    db.user.findUnique({ where: { id: user.id }, select: { tier: true } }),
    listSavedIds(user.id).then((list) => list.slice(0, 3)),
    getWalletBalance(user.id),
    getAvailablePoints(user.id),
    listUserOrders(user.id, locale, 5),
    listUserNotifications(user.id, 20),
    getAccountTotals(user.id),
  ]);
  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const tier = dbUser?.tier ?? user.tier;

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

      <div className="grid grid-cols-2 gap-4 max-[600px]:gap-2.5 min-[721px]:grid-cols-3">
        <Panel
          labelledBy="ov-balance"
          className="max-[720px]:col-span-2"
          innerClassName="flex h-full flex-col"
        >
          <div className="flex items-center gap-2.5">
            <IconTile size="sm">
              <Wallet size={18} strokeWidth={1.75} />
            </IconTile>
            <h2 id="ov-balance" className="text-[13px] leading-5 text-fog">
              {t("account.overview.balance")}
            </h2>
          </div>
          <p className="t-num-xl mt-2 max-[600px]:text-[28px]">{formatMoney(balance, locale)}</p>
          <div className="mt-auto pt-4">
            {seeAll("/account/balance", t("accountLive.balance.topupCta"))}
          </div>
        </Panel>

        <Panel labelledBy="ov-points" innerClassName="flex h-full flex-col">
          <div className="flex items-center gap-2.5">
            <IconTile tone="gold" size="sm">
              <Coins size={18} strokeWidth={1.75} />
            </IconTile>
            <h2 id="ov-points" className="text-[13px] leading-5 text-fog">
              {t("account.overview.points")}
            </h2>
          </div>
          <p className="t-num-xl mt-2 text-gold max-[600px]:text-[24px]">
            {formatInteger(points, locale)}
          </p>
          <div className="mt-auto pt-4">
            {seeAll("/account/points", t("account.points.historyTitle"))}
          </div>
        </Panel>

        <Panel labelledBy="ov-tier" innerClassName="flex h-full flex-col">
          <div className="flex items-center gap-2.5">
            <IconTile size="sm">
              <Crown size={18} strokeWidth={1.75} />
            </IconTile>
            <h2 id="ov-tier" className="text-[13px] leading-5 text-fog">
              {t("account.tier.label")}
            </h2>
          </div>
          <p className="t-num-xl mt-2 text-volt max-[600px]:text-[24px]">
            {t(`account.tier.${tier}`)}
          </p>
          <div className="mt-auto pt-4">
            {RESELLER_ENABLED || tier === "RESELLER"
              ? seeAll(
                  "/account/reseller",
                  tier === "RESELLER"
                    ? t("accountLive.reseller.activeTitle")
                    : t("accountLive.reseller.upgradeTitle"),
                )
              : null}
          </div>
        </Panel>
      </div>

      <StatStrip
        items={[
          {
            key: "spent",
            label: t("accountLive.stats.spent"),
            value: formatMoney(totals.spent, locale),
            href: `/${locale}/account/orders?status=success#order-list`,
          },
          {
            key: "saved",
            label: t("accountLive.stats.saved"),
            value: formatMoney(totals.saved, locale),
            href: `/${locale}/account/orders?status=success&saved=1#order-list`,
            tone: "success",
          },
        ]}
      />

      <Panel labelledBy="ov-notifications">
        <SectionHeader
          id="ov-notifications"
          title={
            unreadCount > 0
              ? `${t("accountLive.notifications.title")} (${unreadCount})`
              : t("accountLive.notifications.title")
          }
          action={
            unreadCount > 0 ? (
              <form action={markNotificationsReadAction.bind(null, locale)}>
                <Button type="submit" variant="secondary" size="sm">
                  {t("accountLive.notifications.markAllRead")}
                </Button>
              </form>
            ) : undefined
          }
        />
        {notifications.length === 0 ? (
          <div className="flex items-center gap-3 text-[14px] text-fog">
            <Bell size={18} strokeWidth={1.5} aria-hidden="true" />
            <span>{t("accountLive.notifications.empty")}</span>
          </div>
        ) : (
          <NotificationList
            locale={locale}
            items={notifications.map((n) => ({
              id: n.id,
              title: n.subject || n.event,
              body: n.body,
              time: formatDateTimeShortWib(n.createdAt, locale),
              unread: !n.readAt,
            }))}
          />
        )}
      </Panel>

      <Panel labelledBy="ov-orders">
        <SectionHeader
          id="ov-orders"
          title={t("account.overview.recentOrders")}
          action={seeAll("/account/orders", t("account.overview.seeAll"))}
        />
        {recentOrders.length === 0 ? (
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
        ) : (
          <ul>
            {recentOrders.map((order) => (
              <OrderRow key={order.invoice} order={order} locale={locale} />
            ))}
          </ul>
        )}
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
                  <Thumb initials={entry.game.initials} coverUrl={entry.game.coverUrl} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{entry.label}</span>
                    <span className="block truncate text-[13px] leading-5 text-fog">
                      {entry.game.name[contentLocale(locale)]}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
