import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { GamesDirectory } from "@/components/store/games-directory";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localizedAlternates } from "@/lib/seo";
import { searchStoreGames, type GameSort } from "@/server/catalog/search";
import { getHomeData } from "@/server/catalog/storefront";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = createTranslator(locale);
  const title = `${t("gamesPage.title")} — ${t("brand.first")} ${t("brand.second")}`;
  const description = t("meta.description");
  return {
    title,
    description,
    alternates: localizedAlternates(locale, "/games"),
    openGraph: { title, description, url: `/${locale}/games` },
  };
}

export default async function GamesPage({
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
  const activeCategory = typeof sp.category === "string" ? sp.category : "";
  const rawSort = typeof sp.sort === "string" ? sp.sort : "az";
  const activeSort: GameSort = rawSort === "popular" || rawSort === "newest" ? rawSort : "az";

  const [home, found] = await Promise.all([
    getHomeData(),
    searchStoreGames({
      category: activeCategory || undefined,
      sort: activeSort,
      locale,
      limit: 1000,
    }),
  ]);

  return (
    <main className="py-10">
      <Container>
        <h1 className="t-h1">{t("gamesPage.title")}</h1>
        <p className="mt-2 text-[14px] text-fog">{t("gamesPage.subtitle")}</p>

        <GamesDirectory
          items={found.items}
          categories={home.categories}
          activeCategory={activeCategory}
          activeSort={activeSort}
          locale={locale}
        />
      </Container>
    </main>
  );
}
