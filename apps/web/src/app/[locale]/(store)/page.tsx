import { Gamepad2 } from "lucide-react";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { CategoryCatalog } from "@/components/store/category-catalog";
import { HeroBanner } from "@/components/store/hero-banner";
import { HotProducts, TrustBar } from "@/components/store/home-sections";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { getHomeData } from "@/server/catalog/storefront";

/**
 * Beranda — 07 §8 & design/mockup.html layar 1. Sejak Batch 02 membaca katalog & banner
 * dari DB (dikelola lewat CMS). Render dinamis: perubahan CMS langsung tampil, dan build
 * tidak butuh koneksi DB. Cache + revalidasi saat simpan CMS dievaluasi di Batch 11.
 *
 * Flash sale (Batch 08) & "Lanjutkan top up" (Batch 04) belum punya data nyata → tidak
 * dirender (tidak ada angka palsu). Angka kepercayaan hanya tampil bila diisi di Setting.
 */
export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const data = await getHomeData();

  return (
    <main>
      <Container>
        <h1 className="sr-only">{t("meta.title")}</h1>

        {data.banners.length > 0 ? (
          <div className="mt-6">
            <HeroBanner banners={data.banners} locale={locale} />
          </div>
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

        {data.trust ? <TrustBar data={data.trust} locale={locale} /> : null}
      </Container>
    </main>
  );
}
