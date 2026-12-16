import { createTranslator, type Locale } from "@/i18n";

import { GameCard } from "../game-card";
import type { Product } from "../types";

/** "Top up game lainnya" (02 CHK-23): maks 6 kartu game, kategori yang sama didahulukan. */
export function RelatedGames({ products, locale }: { products: Product[]; locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <section aria-labelledby="related-title" className="mt-12">
      <h2 id="related-title" className="t-h2 mb-4">
        {t("checkout.related")}
      </h2>
      <div className="grid grid-cols-6 gap-4 max-[960px]:grid-cols-4 max-[600px]:grid-cols-3 max-[600px]:gap-2.5">
        {products.map((p, i) => (
          <GameCard key={p.slug} product={p} locale={locale} index={i} />
        ))}
      </div>
    </section>
  );
}
