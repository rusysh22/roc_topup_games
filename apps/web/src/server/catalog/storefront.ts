import "server-only";

import type {
  ArtIndex,
  Banner,
  CategoryTab,
  FlashItem,
  HotItem,
  Product,
  TrustData,
} from "@/components/store/types";

import { getStoreContentConfig, listActiveAnnouncements } from "../content/service";
import { onePerRegionGroup } from "@/lib/catalog-order";

import { db } from "../db";
import { listActiveFlashSales } from "../promo/flash-sale";
import { getStoreSettings } from "../settings";
import { mediaUrl } from "../storage";

/**
 * Data beranda storefront dari DB. Hanya data publik: game ACTIVE di kategori
 * aktif yang punya minimal satu SKU aktif, banner ACTIVE dalam periode tayang.
 * HOME-07: blok kepercayaan dihitung dari Order SUCCESS, Review non-tersembunyi, dan PaymentMethod aktif;
 * disembunyikan bila transaksi sukses < ambang (`home.trustMinTransactions`).
 */

/** Pola sampul placeholder stabil per slug (1–6) sampai cover resmi diunggah. */
export function artFor(slug: string): ArtIndex {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ((h % 6) + 1) as ArtIndex;
}

export const TRUST_SETTING = "home.trust";

async function computeHomeTrust(minTransactions: number): Promise<TrustData | null> {
  const [txCount, timingRows, revAgg, pmCount] = await Promise.all([
    db.order.count({ where: { internal: false, status: "SUCCESS" } }),
    db.order.findMany({
      where: {
        internal: false,
        status: "SUCCESS",
        paidAt: { not: null },
        completedAt: { not: null },
      },
      select: { paidAt: true, completedAt: true },
      orderBy: [{ completedAt: "desc" }],
      take: 200,
    }),
    db.review.aggregate({
      where: { hidden: false },
      _count: { _all: true },
      _avg: { rating: true },
    }),
    db.paymentMethod.count({ where: { active: true } }),
  ]);

  if (txCount < minTransactions) return null;

  let avgDeliverySeconds = 30;
  if (timingRows.length > 0) {
    let totalSec = 0;
    for (const r of timingRows) {
      const diff = Math.round((r.completedAt!.getTime() - r.paidAt!.getTime()) / 1000);
      totalSec += Math.max(1, diff);
    }
    avgDeliverySeconds = Math.max(1, Math.round(totalSec / timingRows.length));
  }

  const reviews = revAgg._count._all;
  const ratingX10 =
    reviews > 0 && revAgg._avg.rating !== null ? Math.round(revAgg._avg.rating * 10) : 0;

  return {
    transactions: txCount,
    avgDeliverySeconds,
    ratingX10,
    reviews,
    paymentMethods: pmCount,
  };
}

export type HomeAnnouncement = {
  id: string;
  text: { id: string; en: string };
  href: string;
  tone: "info" | "success" | "peach";
};

export async function getHomeData(now = new Date()): Promise<{
  announcements: HomeAnnouncement[];
  banners: Banner[];
  flashSales: FlashItem[];
  flashSaleEndsAt: string | null;
  categories: CategoryTab[];
  products: Product[];
  hot: HotItem[];
  trust: TrustData | null;
  seoText: { id: string; en: string };
}> {
  const [
    bannerRows,
    categoryRows,
    gameRows,
    hotRows,
    flashRows,
    announcementRows,
    contentCfg,
    settings,
  ] = await Promise.all([
    db.banner.findMany({
      where: {
        status: "ACTIVE",
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
        ],
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      take: 6,
    }),
    db.category.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
    }),
    db.game.findMany({
      where: { status: "ACTIVE", category: { active: true }, skus: { some: { active: true } } },
      orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
      include: { category: { select: { slug: true } } },
    }),
    db.sku.findMany({
      where: {
        bestSeller: true,
        active: true,
        game: { status: "ACTIVE", category: { active: true } },
      },
      orderBy: [{ game: { sortOrder: "asc" } }, { sortOrder: "asc" }],
      include: { game: true },
      take: 8,
    }),
    listActiveFlashSales(now),
    listActiveAnnouncements(now),
    getStoreContentConfig(),
    getStoreSettings(),
  ]);
  const trust = await computeHomeTrust(settings.homeTrustMinTransactions);

  const merged = onePerRegionGroup(gameRows, (g) => g);
  const products: Product[] = merged.map(({ item: g, variants }) => ({
    regionCount: variants.length,
    slug: g.slug,
    name: g.nameId,
    nameEn: g.nameEn || undefined,
    publisher: g.publisher || undefined,
    initials: g.initials,
    art: artFor(g.slug),
    region: g.region || undefined,
    category: g.category.slug,
    coverUrl: mediaUrl(g.coverKey),
  }));

  const withGames = new Set(products.map((p) => p.category));
  const categories: CategoryTab[] = categoryRows
    .filter((c) => withGames.has(c.slug))
    .map((c) => ({ key: c.slug, label: { id: c.nameId, en: c.nameEn || c.nameId } }));

  const banners: Banner[] = bannerRows.map((b) => ({
    id: b.id,
    tag: { id: b.tagId, en: b.tagEn || b.tagId },
    title: {
      id: [b.titleId, b.accentId, b.afterId] as const,
      en: b.titleEn
        ? ([b.titleEn, b.accentEn, b.afterEn] as const)
        : ([b.titleId, b.accentId, b.afterId] as const),
    },
    cta: { id: b.ctaId, en: b.ctaEn || b.ctaId },
    href: b.href,
    big: b.big,
    imageUrl: mediaUrl(b.imageKey),
  }));

  // Satu baris per game (SKU terlaris pertama), tampil nama item sebagai detail.
  const seen = new Set<string>();
  const hot: HotItem[] = [];
  for (const s of hotRows) {
    // Varian region dihitung satu game (D-063).
    const key = s.game.regionGroup.trim() || s.gameId;
    if (seen.has(key)) continue;
    seen.add(key);
    hot.push({
      slug: s.game.slug,
      name: s.game.nameId,
      nameEn: s.game.nameEn || undefined,
      initials: s.game.initials,
      publisher: s.game.publisher,
      coverUrl: mediaUrl(s.game.coverKey),
      detail: { id: s.nameId, en: s.nameEn || s.nameId },
    });
  }

  const flashSales: FlashItem[] = flashRows.slice(0, 4).map((f) => ({
    slug: f.gameSlug,
    game: f.gameName.id,
    item: f.skuName,
    price: f.price,
    compareAt: f.compareAt,
    stockLeft: f.stockLeft,
    stockTotal: f.quota,
  }));
  const flashSaleEndsAt = flashRows[0]?.endsAt.toISOString() ?? null;
  const announcements: HomeAnnouncement[] = announcementRows.map((a) => ({
    id: a.id,
    text: { id: a.textId, en: a.textEn || a.textId },
    href: a.href,
    tone: a.tone === "peach" || a.tone === "success" ? a.tone : "info",
  }));

  return {
    announcements,
    banners,
    flashSales,
    flashSaleEndsAt,
    categories,
    products,
    hot,
    trust,
    seoText: contentCfg.homeSeo,
  };
}
