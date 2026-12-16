import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Container } from "@/components/layout/container";
import { Checkout, type CheckoutViewer } from "@/components/store/checkout/checkout";
import { InfoTabs } from "@/components/store/checkout/info-tabs";
import { ProductHeader } from "@/components/store/checkout/product-header";
import { RelatedGames } from "@/components/store/checkout/related-games";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { getProduct, getRelatedProducts } from "@/server/catalog/product";
import { countSavedIds, listSavedIds, MAX_GAME_IDS } from "@/server/account/game-ids";
import { listPaymentMethods } from "@/server/checkout/payment-methods";
import { currentUser } from "@/server/user-session";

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

/**
 * Pembeli yang masuk (CHK-04/16): kontak dari profil + ID tersimpan untuk game ini.
 * Tamu → `null` (checkout tidak berubah).
 */
async function loadViewer(slug: string, fieldKeys: string[]): Promise<CheckoutViewer | null> {
  const user = await currentUser();
  if (!user) return null;
  const [saved, count] = await Promise.all([listSavedIds(user.id), countSavedIds(user.id)]);
  return {
    whatsapp: user.phone ? `+${user.phone}` : "",
    email: user.email,
    saved: saved
      .filter((s) => s.game.slug === slug)
      .map((s) => {
        const vals = fieldKeys.map((k) => s.values[k] ?? "").filter(Boolean);
        return {
          id: s.id,
          label: s.label,
          summary: `${vals[0] ?? ""}${vals.length > 1 ? ` (${vals.slice(1).join(" / ")})` : ""}`,
          values: Object.fromEntries(fieldKeys.map((k) => [k, s.values[k] ?? ""])),
        };
      }),
    canSaveMore: count < MAX_GAME_IDS,
    maxSaved: MAX_GAME_IDS,
  };
}

export default async function TopupPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const product = await loadProduct(slug);
  if (!product) notFound();

  const [methods, related, viewer, sp] = await Promise.all([
    listPaymentMethods(),
    getRelatedProducts(product.slug, product.category),
    loadViewer(
      product.slug,
      product.fields.map((f) => f.key),
    ),
    searchParams,
  ]);
  const savedId = typeof sp.id === "string" ? sp.id : undefined;

  return (
    <main className="pb-16 max-[960px]:pb-28">
      <Container>
        <ProductHeader product={product} locale={locale} />
        <Checkout
          product={product}
          methods={methods}
          locale={locale}
          viewer={viewer}
          initialSavedId={savedId}
        >
          <InfoTabs howTo={product.howTo[locale]} terms={product.terms[locale]} locale={locale} />
        </Checkout>
        {related.length > 0 ? <RelatedGames products={related} locale={locale} /> : null}
      </Container>
    </main>
  );
}
