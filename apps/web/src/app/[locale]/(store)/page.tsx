import { Gamepad2 } from "lucide-react";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { ArticlesSection } from "@/components/store/article-card";
import { CategoryCatalog } from "@/components/store/category-catalog";
import { HeroBanner } from "@/components/store/hero-banner";
import { AnnouncementBar, HotProducts, TrustBar } from "@/components/store/home-sections";
import { PromoCodes } from "@/components/store/promo-codes";
import { SeoText } from "@/components/store/seo-text";
import { Reveal } from "@/components/ui/reveal";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { byDisplayName } from "@/lib/catalog-order";
import { getHomeData } from "@/server/catalog/storefront";
import { latestArticles } from "@/server/content/articles";
import { listHomePromos } from "@/server/promo/home-promos";
import { contentLocale } from "@/i18n/config";

/**
 * Beranda — 07 §8 & design/mockup.html layar 1. Sejak Batch 02 membaca katalog & banner
 * dari DB (dikelola lewat CMS). Render dinamis: perubahan CMS langsung tampil, dan build
 * tidak butuh koneksi DB. Cache + revalidasi saat simpan CMS dievaluasi di Batch 11.
 *
 * Panel "Lanjutkan top up" dihapus atas feedback klien (Batch 12B); artikel/event game tampil
 * 4 terbaru setelah daftar game. Blok flash sale diganti kartu kode promo (D-043). Angka kepercayaan hanya tampil bila diisi di Setting.
 */
export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const [data, articles, promos] = await Promise.all([
    getHomeData(),
    latestArticles(4),
    listHomePromos(),
  ]);
  const seoBody = data.seoText[contentLocale(locale)] || data.seoText.id;

  return (
    <main>
      <Container>
        <h1 className="sr-only">{t("meta.title")}</h1>

        {data.announcements.length > 0 ? (
          <AnnouncementBar items={data.announcements} locale={locale} />
        ) : null}

        {data.banners.length > 0 ? (
          <div className="mt-6">
            <HeroBanner banners={data.banners} locale={locale} />
          </div>
        ) : null}

        {/* Feedback klien Maple (D-043): beranda menampilkan KODE PROMO, bukan flash sale.
            Harga flash sale tetap berlaku di halaman top up. */}
        {promos.length > 0 ? (
          <Reveal>
            <PromoCodes promos={promos} locale={locale} />
          </Reveal>
        ) : null}

        {data.hot.length > 0 ? (
          <Reveal>
            <HotProducts items={data.hot} locale={locale} />
          </Reveal>
        ) : null}

        {data.products.length > 0 ? (
          <Reveal>
            <CategoryCatalog
              products={byDisplayName(data.products, locale, (p) => ({ id: p.name, en: p.nameEn }))}
              categories={data.categories}
              locale={locale}
            />
          </Reveal>
        ) : (
          <EmptyState
            icon={Gamepad2}
            title={t("home.emptyTitle")}
            description={t("home.emptyMessage")}
            className="mt-10"
          />
        )}

        {articles.length > 0 ? (
          <Reveal>
            <ArticlesSection items={articles} locale={locale} />
          </Reveal>
        ) : null}

        <Reveal>
          <TrustBar data={data.trust} locale={locale} />
        </Reveal>
        {seoBody ? <SeoText text={seoBody} locale={locale} /> : null}
      </Container>
    </main>
  );
}
