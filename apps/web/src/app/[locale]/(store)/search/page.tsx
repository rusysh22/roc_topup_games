import { Search } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { GameCard } from "@/components/store/game-card";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { searchStoreGames } from "@/server/catalog/search";

export const dynamic = "force-dynamic";

export default async function SearchPage({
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
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const { items, total } = await searchStoreGames({ q, sort: "popular", limit: 60 });

  return (
    <main className="py-10">
      <Container>
        <h1 className="t-h1">{q ? t("storeSearch.titleFor", { q }) : t("storeSearch.title")}</h1>
        <p className="mt-2 text-[14px] text-fog">{t("storeSearch.subtitle", { count: total })}</p>

        {items.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              icon={Search}
              title={t("storeSearch.emptyTitle")}
              description={t("storeSearch.emptyMessage")}
              action={
                <Link
                  href={localePath(locale, "games")}
                  className={buttonClasses({ variant: "secondary" })}
                >
                  {t("storeSearch.allGames")}
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-6 gap-4 max-[960px]:grid-cols-4 max-[600px]:grid-cols-3 max-[600px]:gap-2.5">
            {items.map((product, index) => (
              <GameCard key={product.slug} product={product} locale={locale} index={index} />
            ))}
          </div>
        )}
      </Container>
    </main>
  );
}
