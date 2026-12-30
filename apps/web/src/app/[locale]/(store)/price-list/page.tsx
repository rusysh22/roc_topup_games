import { Crown, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { PriceListPicker } from "@/components/store/price-list-picker";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { byDisplayName } from "@/lib/catalog-order";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { localizedAlternates } from "@/lib/seo";
import { getGamePriceList, listPriceListGames } from "@/server/catalog/price-list";
import { TIERS, type Tier } from "@/server/catalog/pricing";
import { db } from "@/server/db";
import { currentUser } from "@/server/user-session";
import { contentLocale } from "@/i18n/config";
import { RESELLER_ENABLED } from "@/lib/features";

export const dynamic = "force-dynamic";

/**
 * Kolom Reseller disembunyikan selama fitur reseller belum aktif (D-045), kecuali untuk
 * pengunjung yang memang Reseller (D-053).
 */
function visibleTiers(viewerTier: Tier): Tier[] {
  return TIERS.filter((tier) => RESELLER_ENABLED || tier === "COMMON" || tier === viewerTier);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = createTranslator(locale);
  const title = `${t("priceList.title")} — ${t("brand.first")} ${t("brand.second")}`;
  const description = t("priceList.subtitle");
  return {
    title,
    description,
    alternates: localizedAlternates(locale, "/price-list"),
    openGraph: { title, description, url: `/${locale}/price-list` },
  };
}

/** Feedback R12: harga tier yang lebih murah dari harga umum → mahkota emas. */
function cheaper(prices: Partial<Record<string, bigint>>, tier: string): boolean {
  const base = prices.COMMON;
  const price = prices[tier];
  return tier !== "COMMON" && base !== undefined && price !== undefined && price < base;
}

/** Daftar harga publik per game & tier (feedback klien, OI-18). */
export default async function PriceListPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const sp = await searchParams;
  const games = byDisplayName(await listPriceListGames(), locale, (g) => g.name);
  const wanted = typeof sp.game === "string" ? sp.game : "";
  const activeSlug = games.some((g) => g.slug === wanted) ? wanted : (games[0]?.slug ?? "");
  const [list, viewer] = await Promise.all([
    activeSlug ? getGamePriceList(activeSlug) : null,
    currentUser(),
  ]);
  const viewerTier: Tier = viewer
    ? ((await db.user.findUnique({ where: { id: viewer.id }, select: { tier: true } }))?.tier ??
      "COMMON")
    : "COMMON";
  const tiers = visibleTiers(viewerTier);

  return (
    <main className="py-10">
      <Container>
        <h1 className="t-h1">{t("priceList.title")}</h1>
        <p className="mt-2 max-w-2xl text-[14px] text-fog">{t("priceList.subtitle")}</p>

        {games.length === 0 || !list ? (
          <EmptyState
            icon={ListChecks}
            title={t("priceList.emptyTitle")}
            description={t("priceList.emptyMessage")}
            className="mt-10"
          />
        ) : (
          <div className="mt-6 grid grid-cols-[260px_minmax(0,1fr)] gap-4 max-[960px]:grid-cols-1">
            <div>
              <PriceListPicker games={games} active={activeSlug} locale={locale} />
            </div>

            <section aria-labelledby="pl-game" className="min-w-0 border border-steel bg-carbon">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-steel px-4 py-3">
                <div>
                  <h2 id="pl-game" className="t-h3">
                    {list.name[contentLocale(locale)]}
                  </h2>
                  <p className="text-[13px] text-fog">
                    {t("priceList.yourTier", { tier: t(`priceList.tiers.${viewerTier}`) })}
                  </p>
                </div>
                <ButtonLink href={localePath(locale, `/topup/${list.slug}`)} size="sm">
                  {t("priceList.topUp")}
                </ButtonLink>
              </div>
              {/* HP: kartu per nominal (tabel 3 kolom harga terpotong di 390px). */}
              <ul className="min-[601px]:hidden" data-testid="price-list-mobile">
                {list.rows.map((r) => {
                  const mine = r.prices[viewerTier];
                  const others = tiers.filter(
                    (tier) => tier !== viewerTier && r.prices[tier] !== undefined,
                  );
                  return (
                    <li
                      key={r.code}
                      className="flex items-start justify-between gap-3 border-b border-steel px-4 py-3 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">{r.name[contentLocale(locale)]}</p>
                        {r.group[contentLocale(locale)] ? (
                          <p className="text-[12px] text-fog">{r.group[contentLocale(locale)]}</p>
                        ) : null}
                        {others.length ? (
                          <p className="mt-1 flex flex-wrap gap-x-3 text-[12px] text-fog">
                            {others.map((tier) =>
                              cheaper(r.prices, tier) ? (
                                <span
                                  key={tier}
                                  data-testid="price-crown"
                                  className="num inline-flex items-center gap-1 border border-gold/50 bg-gold-tint px-1.5 font-semibold whitespace-nowrap text-gold"
                                >
                                  <Crown size={12} strokeWidth={2.25} aria-hidden="true" />
                                  {t(`priceList.tiers.${tier}`)}{" "}
                                  {formatMoney(r.prices[tier]!, locale)}
                                </span>
                              ) : (
                                <span key={tier} className="num whitespace-nowrap">
                                  {t(`priceList.tiers.${tier}`)}{" "}
                                  {formatMoney(r.prices[tier]!, locale)}
                                </span>
                              ),
                            )}
                          </p>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[11px] font-semibold text-volt uppercase">
                          {t(`priceList.tiers.${viewerTier}`)}
                        </p>
                        <p className="num text-[15px] font-semibold whitespace-nowrap">
                          {mine !== undefined ? formatMoney(mine, locale) : "–"}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="overflow-x-auto max-[600px]:hidden">
                <table className="w-full min-w-[560px] text-[14px]">
                  <thead>
                    <tr className="border-b border-steel text-left text-[12px] text-fog">
                      <th scope="col" className="px-4 py-2.5 font-medium">
                        {t("priceList.item")}
                      </th>
                      {tiers.map((tier) => (
                        <th
                          key={tier}
                          scope="col"
                          className={cx(
                            "px-4 py-2.5 text-right font-medium whitespace-nowrap",
                            tier === viewerTier && "text-volt",
                          )}
                        >
                          <span className="inline-flex items-center gap-1">
                            {tier !== "COMMON" ? (
                              <Crown size={13} className="text-gold" aria-hidden="true" />
                            ) : null}
                            {t(`priceList.tiers.${tier}`)}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list.rows.map((r) => (
                      <tr key={r.code} className="border-b border-steel last:border-b-0">
                        <th scope="row" className="px-4 py-2.5 text-left font-medium">
                          {r.name[contentLocale(locale)]}
                          {r.group[contentLocale(locale)] ? (
                            <span className="block text-[12px] font-normal text-fog">
                              {r.group[contentLocale(locale)]}
                            </span>
                          ) : null}
                        </th>
                        {tiers.map((tier) => {
                          const price = r.prices[tier];
                          return (
                            <td
                              key={tier}
                              className={cx(
                                "num px-4 py-2.5 text-right whitespace-nowrap",
                                tier === viewerTier ? "font-semibold text-bone" : "text-fog",
                              )}
                            >
                              {price !== undefined && cheaper(r.prices, tier) ? (
                                <span
                                  data-testid="price-crown"
                                  className="inline-flex items-center gap-1 border border-gold/50 bg-gold-tint px-1.5 py-0.5 font-semibold text-gold"
                                  title={t("priceList.cheaperHint")}
                                >
                                  <Crown size={13} strokeWidth={2.25} aria-hidden="true" />
                                  {formatMoney(price, locale)}
                                </span>
                              ) : price !== undefined ? (
                                formatMoney(price, locale)
                              ) : (
                                "–"
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-steel px-4 py-3 text-[12px] leading-5 text-fog">
                {t("priceList.note")}
              </p>
            </section>
          </div>
        )}
      </Container>
    </main>
  );
}
