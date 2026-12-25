import { ArrowRight, Newspaper } from "lucide-react";
import Link from "next/link";

import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { formatDateWib } from "@/lib/format";
import { localePath } from "@/lib/routes";
import type { ArticleCard as ArticleCardData } from "@/server/content/articles";

/**
 * Kartu artikel/event (feedback beranda klien, Batch 12B): gambar 16:9 + label game,
 * judul, dan ajakan top up. Tanpa gambar → bidang graphite polos dengan ikon (tanpa gradien).
 */
export function ArticleCard({ item, locale }: { item: ArticleCardData; locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <Link
      href={localePath(locale, `/articles/${item.slug}`)}
      className="group flex h-full flex-col border border-steel bg-carbon transition-colors duration-[140ms] hover:border-volt"
    >
      <span className="relative block aspect-[16/9] overflow-hidden bg-graphite">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.imageUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-[240ms] ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <span className="grid size-full place-items-center text-ash" aria-hidden="true">
            <Newspaper size={32} strokeWidth={1.25} />
          </span>
        )}
        {item.tag ? (
          <span className="absolute top-2 left-2 bg-void px-2 py-0.5 text-[11px] font-semibold tracking-[0.06em] text-volt uppercase">
            {item.tag}
          </span>
        ) : null}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-3.5">
        <span className="line-clamp-2 font-semibold transition-colors group-hover:text-volt">
          {item.title[contentLocale(locale)]}
        </span>
        <span className="mt-auto flex items-center gap-1 pt-1 text-[13px] text-fog">
          {item.gameName
            ? t("articles.topUpCta", { game: item.gameName[contentLocale(locale)] })
            : t("articles.readMore")}
          <ArrowRight size={14} aria-hidden="true" />
        </span>
        <span className="sr-only">{formatDateWib(item.publishedAt, locale)}</span>
      </span>
    </Link>
  );
}

/** Bagian beranda: 4 artikel terbaru setelah daftar game + tautan ke `/articles`. */
export function ArticlesSection({
  items,
  locale,
}: {
  items: readonly ArticleCardData[];
  locale: Locale;
}) {
  const t = createTranslator(locale);
  return (
    <section aria-labelledby="articles-title" className="mt-12">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 id="articles-title" className="t-h2">
          {t("articles.homeTitle")}
        </h2>
        <Link
          href={localePath(locale, "/articles")}
          className="flex items-center gap-1 text-[14px] font-semibold text-volt hover:underline"
        >
          {t("articles.seeAll")}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <ul className="grid grid-cols-4 gap-3 max-[960px]:grid-cols-2 max-[480px]:grid-cols-1">
        {items.map((a) => (
          <li key={a.slug}>
            <ArticleCard item={a} locale={locale} />
          </li>
        ))}
      </ul>
    </section>
  );
}
