import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Container } from "@/components/layout/container";
import { Checkout, type CheckoutViewer } from "@/components/store/checkout/checkout";
import { InfoTabs } from "@/components/store/checkout/info-tabs";
import { ProductHeader } from "@/components/store/checkout/product-header";
import { RelatedGames } from "@/components/store/checkout/related-games";
import { createTranslator } from "@/i18n";
import { OG_LOCALE, contentLocale, isLocale } from "@/i18n/config";
import { localizedAlternates } from "@/lib/seo";
import { countSavedIds, listSavedIds, MAX_GAME_IDS } from "@/server/account/game-ids";
import type { Tier } from "@/server/catalog/pricing";
import { getProduct, getRelatedProducts } from "@/server/catalog/product";
import { listPaymentMethods } from "@/server/checkout/payment-methods";
import { db } from "@/server/db";
import { getAvailablePoints } from "@/server/points/ledger";
import { listPublicPromos, readPromoScope } from "@/server/promo/promo";
import { getStoreSettings } from "@/server/settings";
import { currentUser } from "@/server/user-session";
import { getWalletBalance } from "@/server/wallet/ledger";

/**
 * Halaman produk & checkout — 02 §6.3. Data dari DB (CMS):
 * harga mengikuti tier pengguna login (`TIERS`, D-049), saldo & poin nyata.
 */
export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;

const loadProduct = cache((slug: string, tier: Tier) => getProduct(slug, tier));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const product = await loadProduct(slug, "COMMON");
  if (!product) return {};
  const t = createTranslator(locale);
  const game = product.name[contentLocale(locale)];
  const title = t("checkout.metaTitle", { game });
  const description = t("checkout.metaDescription", { game });
  return {
    title,
    description,
    alternates: localizedAlternates(locale, `/topup/${slug}`),
    openGraph: {
      type: "website",
      siteName: "Maple TopUp",
      locale: OG_LOCALE[locale],
      title,
      description,
      url: `/${locale}/topup/${slug}`,
      ...(product.coverUrl && { images: [{ url: product.coverUrl, alt: game }] }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(product.coverUrl && { images: [product.coverUrl] }),
    },
  };
}

async function loadViewer(slug: string, fieldKeys: string[]): Promise<CheckoutViewer | null> {
  const sessionUser = await currentUser();
  if (!sessionUser) return null;

  const [freshUser, saved, count, balance, availablePoints] = await Promise.all([
    db.user.findUnique({
      where: { id: sessionUser.id },
      select: { phone: true, email: true, emailVerified: true, tier: true, pinHash: true },
    }),
    listSavedIds(sessionUser.id),
    countSavedIds(sessionUser.id),
    getWalletBalance(sessionUser.id),
    getAvailablePoints(sessionUser.id),
  ]);

  const phone = freshUser?.phone ?? sessionUser.phone;
  const email = freshUser?.email ?? sessionUser.email;

  return {
    whatsapp: phone ? `+${phone}` : "",
    email,
    emailVerified: freshUser?.emailVerified ?? sessionUser.emailVerified,
    tier: freshUser?.tier ?? sessionUser.tier,
    balance: balance.toString(),
    availablePoints,
    hasPin: Boolean(freshUser?.pinHash),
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

  const sessionUser = await currentUser();
  const dbTier = sessionUser
    ? ((
        await db.user.findUnique({
          where: { id: sessionUser.id },
          select: { tier: true },
        })
      )?.tier ?? sessionUser.tier)
    : "COMMON";

  const product = await loadProduct(slug, dbTier);
  if (!product) notFound();

  const [methods, related, viewer, settings, rawPromos, sp] = await Promise.all([
    listPaymentMethods(),
    getRelatedProducts(product.slug, product.category, product.regionGroup, locale),
    loadViewer(
      product.slug,
      product.fields.map((f) => f.key),
    ),
    getStoreSettings(),
    listPublicPromos(),
    searchParams,
  ]);
  const savedId = typeof sp.id === "string" ? sp.id : undefined;
  const initialPromo = typeof sp.promo === "string" ? sp.promo : undefined;

  const publicPromos = rawPromos
    .filter((p) => {
      const s = readPromoScope(p.scope);
      if (s.gameIds?.length && !s.gameIds.includes(product.id)) return false;
      if (s.categoryIds?.length && !s.categoryIds.includes(product.categoryId)) return false;
      if (s.tiers?.length && !s.tiers.includes(dbTier)) return false;
      return true;
    })
    .map((p) => ({
      code: p.code,
      description: {
        id: p.descriptionId,
        en: p.descriptionEn || p.descriptionId,
      },
    }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name[contentLocale(locale)],
    brand: { "@type": "Brand", name: product.publisher || "Maple TopUp" },
    ...(product.coverUrl && { image: product.coverUrl }),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "IDR",
      lowPrice: String(
        Math.min(...product.groups.flatMap((g) => g.items.map((i) => Number(i.price)))),
      ),
      offerCount: product.groups.reduce((acc, g) => acc + g.items.length, 0),
    },
    ...(product.rating.count > 0 && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: (product.rating.averageX10 / 10).toFixed(1),
        reviewCount: product.rating.count,
        bestRating: 5,
        worstRating: 1,
      },
    }),
  };

  return (
    <main className="pb-16 max-[960px]:pb-[calc(112px+env(safe-area-inset-bottom))]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Container>
        <ProductHeader product={product} locale={locale} />
        <Checkout
          product={product}
          methods={methods}
          locale={locale}
          viewer={viewer}
          initialSavedId={savedId}
          publicPromos={publicPromos}
          initialPromo={initialPromo}
          pointsConfig={{
            maxBp: settings.pointsRedeemMaxBp,
            valueIdr: settings.pointsValueIdr,
            earnBp: settings.pointsEarnEnabled ? product.pointRateBp : 0,
          }}
        >
          <InfoTabs
            howTo={product.howTo[contentLocale(locale)]}
            terms={product.terms[contentLocale(locale)]}
            reviews={product.reviews}
            rating={product.rating}
            locale={locale}
          />
        </Checkout>
        {related.length > 0 ? <RelatedGames products={related} locale={locale} /> : null}
      </Container>
    </main>
  );
}
