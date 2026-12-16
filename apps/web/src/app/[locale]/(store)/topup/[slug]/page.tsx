import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Container } from "@/components/layout/container";
import { Checkout } from "@/components/store/checkout/checkout";
import { InfoTabs } from "@/components/store/checkout/info-tabs";
import { ProductHeader } from "@/components/store/checkout/product-header";
import { RelatedGames } from "@/components/store/checkout/related-games";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { getProduct, getRelatedProducts } from "@/server/catalog/product";
import { listPaymentMethods } from "@/server/checkout/payment-methods";

/**
 * Halaman produk & checkout — 02 §6.3, design/mockup.html layar 2. Data dari DB (CMS):
 * perubahan harga/SKU langsung tampil. Belum ada order/pembayaran (Batch 05): tombol Bayar
 * memanggil endpoint yang jujur membalas NOT_IMPLEMENTED.
 */
export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;

/** Dipakai metadata & halaman dalam satu render → satu query. */
const loadProduct = cache((slug: string) => getProduct(slug));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const product = await loadProduct(slug);
  if (!product) return {};
  const t = createTranslator(locale);
  const game = product.name[locale];
  return {
    title: t("checkout.metaTitle", { game }),
    description: t("checkout.metaDescription", { game }),
    alternates: { languages: { id: `/id/topup/${slug}`, en: `/en/topup/${slug}` } },
  };
}

export default async function TopupPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const product = await loadProduct(slug);
  if (!product) notFound();

  const [methods, related] = await Promise.all([
    listPaymentMethods(),
    getRelatedProducts(product.slug, product.category),
  ]);

  return (
    <main className="pb-16 max-[960px]:pb-28">
      <Container>
        <ProductHeader product={product} locale={locale} />
        <Checkout product={product} methods={methods} locale={locale}>
          <InfoTabs howTo={product.howTo[locale]} terms={product.terms[locale]} locale={locale} />
        </Checkout>
        {related.length > 0 ? <RelatedGames products={related} locale={locale} /> : null}
      </Container>
    </main>
  );
}
