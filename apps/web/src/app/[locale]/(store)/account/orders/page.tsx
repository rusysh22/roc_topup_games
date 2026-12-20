import { ReceiptText } from "lucide-react";
import { notFound } from "next/navigation";

import {
  OrderRow,
  Panel,
  SectionHeader,
  type AccountOrderStatus,
} from "@/components/account/parts";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { listUserOrderGameOptions, listUserOrders } from "@/server/account/orders";
import { requireUser } from "@/server/user-session";

const STATUS_OPTIONS: AccountOrderStatus[] = [
  "success",
  "processing",
  "pending",
  "failed",
  "refunded",
];

export default async function AccountOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const { user } = await requireUser(locale, `/${locale}/account/orders`);
  const sp = await searchParams;

  const statusParam =
    typeof sp.status === "string" && STATUS_OPTIONS.includes(sp.status as AccountOrderStatus)
      ? (sp.status as AccountOrderStatus)
      : undefined;
  const gameParam = typeof sp.game === "string" && sp.game.trim() ? sp.game.trim() : undefined;
  const fromParam = typeof sp.from === "string" && sp.from.trim() ? sp.from.trim() : undefined;
  const toParam = typeof sp.to === "string" && sp.to.trim() ? sp.to.trim() : undefined;
  const hasFilters = Boolean(statusParam || gameParam || fromParam || toParam);

  const [orders, gameOptions] = await Promise.all([
    listUserOrders(user.id, locale, {
      status: statusParam,
      gameSlug: gameParam,
      from: fromParam,
      to: toParam,
    }),
    listUserOrderGameOptions(user.id, locale),
  ]);

  return (
    <div className="space-y-4">
      <SectionHeader as="h1" title={t("account.orders.title")} />

      <form
        method="GET"
        action={`/${locale}/account/orders`}
        className="grid gap-3 border border-steel bg-graphite p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div>
          <label htmlFor="flt-status" className="mb-1 block text-[12px] text-fog">
            {t("accountLive.ordersFilter.statusLabel")}
          </label>
          <select
            id="flt-status"
            name="status"
            defaultValue={statusParam ?? ""}
            className="h-10 w-full border border-steel bg-void px-3 text-[13px] text-bone outline-none focus:border-volt"
          >
            <option value="">{t("accountLive.ordersFilter.allStatuses")}</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {t(`account.orders.status.${s}`)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="flt-game" className="mb-1 block text-[12px] text-fog">
            {t("accountLive.ordersFilter.gameLabel")}
          </label>
          <select
            id="flt-game"
            name="game"
            defaultValue={gameParam ?? ""}
            className="h-10 w-full border border-steel bg-void px-3 text-[13px] text-bone outline-none focus:border-volt"
          >
            <option value="">{t("accountLive.ordersFilter.allGames")}</option>
            {gameOptions.map((g) => (
              <option key={g.slug} value={g.slug}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="flt-from" className="mb-1 block text-[12px] text-fog">
            {t("accountLive.ordersFilter.fromLabel")}
          </label>
          <input
            id="flt-from"
            name="from"
            type="date"
            defaultValue={fromParam ?? ""}
            className="h-10 w-full border border-steel bg-void px-3 text-[13px] text-bone outline-none focus:border-volt"
          />
        </div>

        <div>
          <label htmlFor="flt-to" className="mb-1 block text-[12px] text-fog">
            {t("accountLive.ordersFilter.toLabel")}
          </label>
          <input
            id="flt-to"
            name="to"
            type="date"
            defaultValue={toParam ?? ""}
            className="h-10 w-full border border-steel bg-void px-3 text-[13px] text-bone outline-none focus:border-volt"
          />
        </div>

        <div className="flex items-end gap-2">
          <Button type="submit" size="sm" className="flex-1">
            {t("accountLive.ordersFilter.apply")}
          </Button>
          {hasFilters ? (
            <ButtonLink href={localePath(locale, "/account/orders")} variant="secondary" size="sm">
              {t("accountLive.ordersFilter.reset")}
            </ButtonLink>
          ) : null}
        </div>
      </form>

      <Panel>
        {orders.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title={t("accountLive.ordersEmptyTitle")}
            description={t("accountLive.ordersEmptyMessage")}
            action={
              hasFilters ? (
                <ButtonLink
                  href={localePath(locale, "/account/orders")}
                  variant="secondary"
                  size="sm"
                >
                  {t("accountLive.ordersFilter.reset")}
                </ButtonLink>
              ) : (
                <ButtonLink href={localePath(locale)} variant="secondary" size="sm">
                  {t("accountLive.browseGames")}
                </ButtonLink>
              )
            }
          />
        ) : (
          <ul>
            {orders.map((order) => (
              <OrderRow key={order.invoice} order={order} locale={locale} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
