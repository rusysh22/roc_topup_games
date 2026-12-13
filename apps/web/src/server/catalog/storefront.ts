import "server-only";

import type {
  ArtIndex,
  Banner,
  CategoryTab,
  HotItem,
  Product,
  TrustData,
} from "@/components/store/types";

import { db } from "../db";
import { mediaUrl } from "../storage";

/**
 * Data beranda storefront dari DB (Batch 02). Hanya data publik: game ACTIVE di kategori
 * aktif yang punya minimal satu SKU aktif, banner ACTIVE dalam periode tayang.
 * Flash sale (Batch 08) & "Lanjutkan top up" (Batch 04) belum punya data → tidak dirender.
 */

/** Pola sampul placeholder stabil per slug (1–6) sampai cover resmi diunggah. */
export function artFor(slug: string): ArtIndex {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ((h % 6) + 1) as ArtIndex;
}

export const TRUST_SETTING = "home.trust";

function readTrust(value: unknown): TrustData | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  const keys = [
    "transactions",
    "avgDeliverySeconds",
    "ratingX10",
    "reviews",
    "paymentMethods",
  ] as const;
  if (
    !keys.every((k) => typeof v[k] === "number" && Number.isInteger(v[k]) && (v[k] as number) >= 0)
  ) {
    return null;
  }
  return v as TrustData;
}

export async function getHomeData(now = new Date()): Promise<{
  banners: Banner[];
  categories: CategoryTab[];
  products: Product[];
  hot: HotItem[];
  trust: TrustData | null;
}> {
  const [bannerRows, categoryRows, gameRows, hotRows, trustRow] = await Promise.all([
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
    db.setting.findUnique({ where: { key: TRUST_SETTING } }),
  ]);

  const products: Product[] = gameRows.map((g) => ({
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
    if (seen.has(s.gameId)) continue;
    seen.add(s.gameId);
    hot.push({
      slug: s.game.slug,
      name: s.game.nameId,
      initials: s.game.initials,
      detail: { id: s.nameId, en: s.nameEn || s.nameId },
    });
  }

  return { banners, categories, products, hot, trust: readTrust(trustRow?.value) };
}
