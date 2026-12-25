"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";

import { GameCard } from "./game-card";
import type { CategoryTab, Product } from "./types";

const INITIAL = 12;

/**
 * Tab kategori + grid GameCard (mockup `.tabs`, `.games`; H5, H8).
 * Grid 6 kolom (≤960: 4, ≤600: 3). Ganti tab → grid di-mount ulang sehingga stagger
 * masuk (H5) diputar lagi. 12 kartu pertama, sisanya lewat "Tampilkan lebih banyak".
 */
export function CategoryCatalog({
  products,
  categories,
  locale,
}: {
  products: readonly Product[];
  categories: readonly CategoryTab[];
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const [category, setCategory] = useState<string>(categories[0]?.key ?? "");
  const [expanded, setExpanded] = useState(false);

  const list = products.filter((p) => p.category === category);
  const visible = expanded ? list : list.slice(0, INITIAL);

  return (
    <section aria-label={t("home.categories")} className="mt-10">
      <SegmentedTabs
        idBase="cat"
        label={t("home.categories")}
        value={category}
        onValueChange={(next) => {
          setCategory(next);
          setExpanded(false);
        }}
        items={categories.map((c) => ({
          value: c.key,
          label: c.label[contentLocale(locale)] || c.label.id,
        }))}
        className="mb-4"
      />
      <div
        id="cat-panel"
        role="tabpanel"
        aria-labelledby={`cat-tab-${category}`}
        key={category}
        className="grid grid-cols-6 gap-4 max-[960px]:grid-cols-4 max-[600px]:grid-cols-3 max-[600px]:gap-2.5"
      >
        {visible.map((product, index) => (
          <GameCard key={product.slug} product={product} locale={locale} index={index} />
        ))}
      </div>
      {list.length > INITIAL ? (
        <div className="mt-6 text-center">
          <Button
            variant="secondary"
            onClick={() => setExpanded((v) => !v)}
            aria-controls="cat-panel"
          >
            {expanded ? t("common.showLess") : t("common.showMore")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
