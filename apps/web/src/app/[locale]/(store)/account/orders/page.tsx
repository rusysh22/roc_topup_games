import { ArrowRight, CalendarRange, ReceiptText, SlidersHorizontal } from "lucide-react";
import { notFound } from "next/navigation";

import { StatStrip, StatusTabs } from "@/components/account/order-summary-panels";
import { OrderRow, Panel, SectionHeader } from "@/components/account/parts";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import {
  countUserOrders,
  getAccountTotals,
  listUserOrderGameOptions,
  listUserOrders,
  type AccountOrderTab,
} from "@/server/account/orders";
import { requireUser } from "@/server/user-session";

const field =
  "h-9 border border-steel bg-void px-2.5 text-[13px] text-bone outline-none focus:border-volt";

const STATUS_OPTIONS: AccountOrderTab[] = [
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
    typeof sp.status === "string" && STATUS_OPTIONS.includes(sp.status as AccountOrderTab)
      ? (sp.status as AccountOrderTab)
      : undefined;
  const gameParam = typeof sp.game === "string" && sp.game.trim() ? sp.game.trim() : undefined;
  const fromParam = typeof sp.from === "string" && sp.from.trim() ? sp.from.trim() : undefined;
  const toParam = typeof sp.to === "string" && sp.to.trim() ? sp.to.trim() : undefined;
  const savedOnly = sp.saved === "1";
  const hasFilters = Boolean(savedOnly || statusParam || gameParam || fromParam || toParam);

  const [orders, gameOptions, counts, totals] = await Promise.all([
    listUserOrders(user.id, locale, {
      status: statusParam,
      gameSlug: gameParam,
      from: fromParam,
      to: toParam,
      savedOnly,
    }),
    listUserOrderGameOptions(user.id, locale),
    countUserOrders(user.id, { gameSlug: gameParam, from: fromParam, to: toParam, savedOnly }),
    getAccountTotals(user.id),
  ]);

  const ordersPath = `/${locale}/account/orders`;
  const tabHref = (status?: AccountOrderTab) => {
    const q = new URLSearchParams();
    if (status) q.set("status", status);
    if (gameParam) q.set("game", gameParam);
    if (fromParam) q.set("from", fromParam);
    if (toParam) q.set("to", toParam);
    if (savedOnly) q.set("saved", "1");
    const qs = q.toString();
    return `${ordersPath}${qs ? `?${qs}` : ""}`;
  };
  const tabs = (["all", "pending", "processing", "success", "failed", "refunded"] as const).map(
    (k) => ({
      key: k,
      label: t(`accountLive.stats.tabs.${k}`),
      count: formatInteger(counts[k], locale),
      href: tabHref(k === "all" ? undefined : k),
      active: k === (statusParam ?? "all"),
    }),
  );
  const matching = counts[statusParam ?? "all"];

  return (
    <div className="space-y-4">
      <SectionHeader as="h1" title={t("account.orders.title")} />

      <StatStrip
        items={[
          {
            key: "spent",
            label: t("accountLive.stats.spent"),
            value: formatMoney(totals.spent, locale),
            href: `${ordersPath}?status=success#order-list`,
          },
          {
            key: "toppedUp",
            label: t("accountLive.stats.toppedUp"),
            value: formatMoney(totals.toppedUp, locale),
            href: `/${locale}/account/balance?type=TOPUP#wallet-history`,
          },
          {
            key: "completed",
            label: t("accountLive.stats.completed"),
            value: formatInteger(totals.completed, locale),
            href: `${ordersPath}?status=success#order-list`,
          },
          {
            key: "refunded",
            label: t("accountLive.stats.refunded"),
            value: formatMoney(totals.refunded, locale),
            href: `${ordersPath}?status=refunded#order-list`,
            hint:
              totals.refundsOpen > 0
                ? t("accountLive.stats.refundsOpen", {
                    count: formatInteger(totals.refundsOpen, locale),
                  })
                : undefined,
          },
        ]}
      />
      <StatusTabs label={t("accountLive.ordersFilter.statusLabel")} tabs={tabs} />

      {/* Feedback R11: filter satu bilah ringkas (label hanya untuk pembaca layar, ikon sebagai
          penanda); HP = 2 baris: rentang tanggal, lalu game + tombol. */}
      <form
        method="GET"
        action={`/${locale}/account/orders`}
        className="flex flex-wrap items-center gap-2 border border-steel bg-graphite p-2.5"
      >
        {/* Status dipilih lewat tab di atas; dibawa agar tidak hilang saat filter diterapkan. */}
        {statusParam ? <input type="hidden" name="status" value={statusParam} /> : null}
        {savedOnly ? <input type="hidden" name="saved" value="1" /> : null}
        <label htmlFor="flt-game" className="sr-only">
          {t("accountLive.ordersFilter.gameLabel")}
        </label>
        <select
          id="flt-game"
          name="game"
          defaultValue={gameParam ?? ""}
          className={`${field} min-w-[110px] flex-1`}
        >
          <option value="">{t("accountLive.ordersFilter.allGames")}</option>
          {gameOptions.map((g) => (
            <option key={g.slug} value={g.slug}>
              {g.name}
            </option>
          ))}
        </select>
        <div className="flex h-9 min-w-[270px] flex-[2] items-center max-[600px]:order-first max-[600px]:basis-full gap-1.5 border border-steel bg-void pl-2.5 focus-within:border-volt">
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
        <div className="flex shrink-0 items-center gap-1.5">
          <Button type="submit" size="sm">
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

      <div id="order-list" data-nav-dim="" className="scroll-mt-28">
        <Panel>
          {savedOnly ? (
            <p className="border-b border-steel pb-3 text-[13px] text-fog">
              {t("accountLive.stats.savedOnly")}
            </p>
          ) : null}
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
          {matching > orders.length ? (
            <p className="border-t border-steel pt-3 text-[13px] text-fog">
              {t("accountLive.stats.latestOnly", {
                shown: formatInteger(orders.length, locale),
                total: formatInteger(matching, locale),
              })}
            </p>
          ) : null}
        </Panel>
      </div>
    </div>
  );
}
