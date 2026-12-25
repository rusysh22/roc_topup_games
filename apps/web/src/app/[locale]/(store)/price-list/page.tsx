import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { PriceListPicker } from "@/components/store/price-list-picker";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { localizedAlternates } from "@/lib/seo";
import { getGamePriceList, listPriceListGames } from "@/server/catalog/price-list";
import { db } from "@/server/db";
import { currentUser } from "@/server/user-session";
import { contentLocale } from "@/i18n/config";
import { RESELLER_ENABLED } from "@/lib/features";

export const dynamic = "force-dynamic";

// Kolom Reseller disembunyikan selama fitur reseller belum aktif (D-045).
const TIERS = RESELLER_ENABLED
  ? (["PUBLIC", "MEMBER", "RESELLER"] as const)
  : (["PUBLIC", "MEMBER"] as const);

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
  const games = await listPriceListGames();
  const wanted = typeof sp.game === "string" ? sp.game : "";
  const activeSlug = games.some((g) => g.slug === wanted) ? wanted : (games[0]?.slug ?? "");
  const [list, viewer] = await Promise.all([
    activeSlug ? getGamePriceList(activeSlug) : null,
    currentUser(),
  ]);
  const viewerTier = viewer
    ? ((await db.user.findUnique({ where: { id: viewer.id }, select: { tier: true } }))?.tier ??
      "PUBLIC")
    : "PUBLIC";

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
              <div className="overflow-x-auto">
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
                          className={cx(
                            "px-4 py-2.5 text-right font-medium whitespace-nowrap",
                            tier === viewerTier && "text-volt",
                          )}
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
                        {TIERS.map((tier) => {
                          const price = r.prices[tier];
                          return (
                            <td
                              key={tier}
                              className={cx(
                                "num px-4 py-2.5 text-right whitespace-nowrap",
                                tier === viewerTier ? "font-semibold text-bone" : "text-fog",
                              )}
                            >
                              {price !== undefined ? formatMoney(price, locale) : "–"}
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
