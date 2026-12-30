import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { PriceListPicker } from "@/components/store/price-list-picker";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { byDisplayName } from "@/lib/catalog-order";
import { formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { localizedAlternates } from "@/lib/seo";
import { getGamePriceList, listPriceListGames } from "@/server/catalog/price-list";
import { TIERS, type Tier } from "@/server/catalog/pricing";
import { db } from "@/server/db";
import { currentUser } from "@/server/user-session";
import { contentLocale } from "@/i18n/config";

export const dynamic = "force-dynamic";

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

/**
 * Daftar harga publik per game & tier (feedback klien, OI-18). Semua tier tampil untuk siapa
 * pun, termasuk yang belum masuk, dengan gaya yang sama (D-068).
 */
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
                  return (
                    <li
                      key={r.code}
                      className="flex items-center justify-between gap-3 border-b border-steel px-4 py-3 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">{r.name[contentLocale(locale)]}</p>
                        {r.group[contentLocale(locale)] ? (
                          <p className="text-[12px] text-fog">{r.group[contentLocale(locale)]}</p>
                        ) : null}
                      </div>
                      <dl className="shrink-0 space-y-0.5">
                        {TIERS.map((tier) => (
                          <div key={tier} className="flex items-baseline justify-end gap-2.5">
                            <dt className="text-[12px] text-fog">{t(`priceList.tiers.${tier}`)}</dt>
                            <dd className="num min-w-[92px] text-right text-[14px] font-semibold whitespace-nowrap">
                              {r.prices[tier] !== undefined
                                ? formatMoney(r.prices[tier], locale)
                                : "–"}
                            </dd>
                          </div>
                        ))}
                      </dl>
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
                      {TIERS.map((tier) => (
                        <th
                          key={tier}
                          scope="col"
                          className="px-4 py-2.5 text-right font-medium whitespace-nowrap"
                        >
                          {t(`priceList.tiers.${tier}`)}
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
                        {TIERS.map((tier) => (
                          <td
                            key={tier}
                            className="num px-4 py-2.5 text-right font-semibold whitespace-nowrap text-bone"
                          >
                            {r.prices[tier] !== undefined
                              ? formatMoney(r.prices[tier], locale)
                              : "–"}
                          </td>
                        ))}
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
