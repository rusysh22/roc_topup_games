import { ArrowRight, CalendarRange, ReceiptText, SlidersHorizontal } from "lucide-react";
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

const field =
  "h-9 border border-steel bg-void px-2.5 text-[13px] text-bone outline-none focus:border-volt";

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

      {/* Feedback R11: filter satu bilah ringkas (label hanya untuk pembaca layar, ikon sebagai
          penanda); HP = 2 baris: status + game, lalu rentang tanggal + tombol. */}
      <form
        method="GET"
        action={`/${locale}/account/orders`}
        className="flex flex-wrap items-center gap-2 border border-steel bg-graphite p-2.5"
      >
        <label htmlFor="flt-status" className="sr-only">
          {t("accountLive.ordersFilter.statusLabel")}
        </label>
        <select
          id="flt-status"
          name="status"
          defaultValue={statusParam ?? ""}
          className={`${field} min-w-[130px] flex-1`}
        >
          <option value="">{t("accountLive.ordersFilter.allStatuses")}</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {t(`account.orders.status.${s}`)}
            </option>
          ))}
        </select>
        <label htmlFor="flt-game" className="sr-only">
          {t("accountLive.ordersFilter.gameLabel")}
        </label>
        <select
          id="flt-game"
          name="game"
          defaultValue={gameParam ?? ""}
          className={`${field} min-w-[130px] flex-1`}
        >
          <option value="">{t("accountLive.ordersFilter.allGames")}</option>
          {gameOptions.map((g) => (
            <option key={g.slug} value={g.slug}>
              {g.name}
            </option>
          ))}
        </select>
        <div className="flex h-9 min-w-[270px] flex-[2] items-center gap-1.5 border border-steel bg-void pl-2.5 focus-within:border-volt">
          <CalendarRange
            size={15}
            strokeWidth={1.75}
            className="shrink-0 text-fog"
            aria-hidden="true"
          />
          <label htmlFor="flt-from" className="sr-only">
            {t("accountLive.ordersFilter.fromLabel")}
          </label>
          <input
            id="flt-from"
            name="from"
            type="date"
            defaultValue={fromParam ?? ""}
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-bone outline-none"
          />
          <ArrowRight size={13} className="shrink-0 text-ash" aria-hidden="true" />
          <label htmlFor="flt-to" className="sr-only">
            {t("accountLive.ordersFilter.toLabel")}
          </label>
          <input
            id="flt-to"
            name="to"
            type="date"
            defaultValue={toParam ?? ""}
            className="h-full min-w-0 flex-1 bg-transparent pr-2 text-[13px] text-bone outline-none"
          />
        </div>
        <div className="flex shrink-0 items-center gap-1.5 max-[600px]:w-full">
          <Button type="submit" size="sm" className="max-[600px]:flex-1">
            <SlidersHorizontal size={15} aria-hidden="true" />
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
