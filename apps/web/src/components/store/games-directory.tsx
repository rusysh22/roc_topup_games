"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";
import type { GameSort } from "@/server/catalog/search";

import { GameCard } from "./game-card";
import type { CategoryTab, Product } from "./types";

const PAGE_SIZE = 18;

export function GamesDirectory({
  items,
  categories,
  activeCategory,
  activeSort,
  locale,
}: {
  items: readonly Product[];
  categories: readonly CategoryTab[];
  activeCategory: string;
  activeSort: GameSort;
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const router = useRouter();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [pending, startTransition] = useTransition();

  const visible = items.slice(0, limit);

  function go(cat: string, sort: GameSort) {
    const sp = new URLSearchParams();
    if (cat) sp.set("category", cat);
    if (sort !== "az") sp.set("sort", sort);
    const qs = sp.toString();
    startTransition(() => {
      router.push(localePath(locale, qs ? `games?${qs}` : "games") as never);
    });
  }

  const sorts: { key: GameSort; label: string }[] = [
    { key: "az", label: t("gamesPage.sortAz") },
    { key: "popular", label: t("gamesPage.sortPopular") },
    { key: "newest", label: t("gamesPage.sortNewest") },
  ];

  return (
    <section aria-label={t("gamesPage.title")} className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-steel pb-3">
        <div role="tablist" aria-label={t("home.categories")} className="flex flex-wrap gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={!activeCategory}
            onClick={() => go("", activeSort)}
            className={cx(
              "h-9 border px-3 text-[13px] font-semibold transition-colors",
              !activeCategory
                ? "border-volt bg-volt text-volt-ink"
                : "border-steel bg-graphite text-fog hover:border-bone hover:text-bone",
            )}
          >
            {t("gamesPage.allCategories")}
          </button>
          {categories.map((cat) => {
            const on = activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => go(cat.key, activeSort)}
                className={cx(
                  "h-9 border px-3 text-[13px] font-semibold transition-colors",
                  on
                    ? "border-volt bg-volt text-volt-ink"
                    : "border-steel bg-graphite text-fog hover:border-bone hover:text-bone",
                )}
              >
                {cat.label[contentLocale(locale)] || cat.label.id}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[12px] text-fog">{t("gamesPage.sortLabel")}:</span>
          {sorts.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => go(activeCategory, s.key)}
              aria-pressed={activeSort === s.key}
              className={cx(
                "h-8 border px-2.5 text-[12px] font-semibold transition-colors",
                activeSort === s.key
                  ? "border-volt text-volt"
                  : "border-steel text-fog hover:border-bone hover:text-bone",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-[13px] text-fog">
        {t("gamesPage.count", { shown: visible.length, total: items.length })}
      </p>

      {pending ? <span hidden data-nav-pending="" /> : null}
      <div
        data-nav-dim=""
        className="mt-4 grid grid-cols-6 gap-4 max-[960px]:grid-cols-4 max-[600px]:grid-cols-3 max-[600px]:gap-2.5"
      >
        {visible.map((product, index) => (
          <GameCard key={product.slug} product={product} locale={locale} index={index} />
        ))}
      </div>

      {visible.length < items.length ? (
        <div className="mt-8 text-center">
          <Button variant="secondary" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
            {t("gamesPage.loadMore")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
