import { Gamepad2 } from "lucide-react";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { ArticlesSection } from "@/components/store/article-card";
import { CategoryCatalog } from "@/components/store/category-catalog";
import { HeroBanner } from "@/components/store/hero-banner";
import {
  AnnouncementBar,
  FlashSale,
  HotProducts,
  RecentTransactions,
  TrustBar,
} from "@/components/store/home-sections";
import { SeoText } from "@/components/store/seo-text";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { listRecentTransactions } from "@/server/catalog/recent-transactions";
import { getHomeData } from "@/server/catalog/storefront";
import { latestArticles } from "@/server/content/articles";
import { contentLocale } from "@/i18n/config";

/**
 * Beranda — 07 §8 & design/mockup.html layar 1. Sejak Batch 02 membaca katalog & banner
 * dari DB (dikelola lewat CMS). Render dinamis: perubahan CMS langsung tampil, dan build
 * tidak butuh koneksi DB. Cache + revalidasi saat simpan CMS dievaluasi di Batch 11.
 *
 * Panel "Lanjutkan top up" dihapus atas feedback klien (Batch 12B); artikel/event game tampil
 * 4 terbaru setelah daftar game. Angka kepercayaan hanya tampil bila diisi di Setting.
 */
export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const [data, articles, recent] = await Promise.all([
    getHomeData(),
    latestArticles(4),
    listRecentTransactions(10),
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

        {data.flashSales.length > 0 ? (
          <FlashSale items={data.flashSales} endsAt={data.flashSaleEndsAt} locale={locale} />
        ) : null}

        {data.hot.length > 0 ? <HotProducts items={data.hot} locale={locale} /> : null}

        {data.products.length > 0 ? (
          <CategoryCatalog products={data.products} categories={data.categories} locale={locale} />
        ) : (
          <EmptyState
            icon={Gamepad2}
            title={t("home.emptyTitle")}
            description={t("home.emptyMessage")}
            className="mt-10"
          />
        )}

        {recent.length > 0 ? <RecentTransactions items={recent} locale={locale} /> : null}

        {articles.length > 0 ? <ArticlesSection items={articles} locale={locale} /> : null}

        {data.trust ? <TrustBar data={data.trust} locale={locale} /> : null}
        {seoBody ? <SeoText text={seoBody} locale={locale} /> : null}
      </Container>
    </main>
  );
}
