import "server-only";

import type { Locale } from "@/i18n/config";
import { byDisplayName, byPrice, onePerRegionGroup } from "@/lib/catalog-order";
import { itemThemeFor } from "@/lib/item-theme";
import { isIconPreset, type ItemIconSpec } from "@/lib/item-icons";
import type { ArtIndex, L10n, Product } from "@/components/store/types";

import { db } from "../db";
import { getActiveFlashSalesByGame } from "../promo/flash-sale";
import { getGameReviewsAndRating } from "../reviews/service";
import { mediaUrl } from "../storage";

import { readFields } from "./account-schemas";
import type { Tier } from "./pricing";
import { artFor } from "./storefront";

/**
 * Data halaman produk/checkout (02 §6.3) dari DB. Hanya data publik: game ACTIVE di kategori
 * aktif, SKU aktif yang punya harga untuk tier pembeli. Tanpa login level = COMMON.
 *
 * Sengaja TIDAK ada di sini (belum ada sumber data, bukan dikarang):
 * - harga coret / persen diskon → flash sale & promo (Batch 08)
 * - rating & jumlah terjual → ulasan & order nyata (Batch 05/09)
 * - poin yang didapat → aturan poin (Batch 07)
 */

export type DeliveryType = "AUTO" | "MANUAL";

export type CheckoutField = {
  key: string;
  label: L10n;
  type: "text" | "number" | "select";
  /** Sumber regex dari CMS ("" = tanpa validasi format). Divalidasi ulang di server. */
  regex: string;
  placeholder: string;
  options: string[];
};

export type CheckoutItem = {
  id: string;
  code: string;
  name: L10n;
  baseQty: number;
  bonusQty: number;
  /** Harga final (tier pembeli, atau harga flash sale bila sedang aktif), bigint Rupiah. */
  price: bigint;
  /** Harga normal sebelum flash sale, bila sedang flash sale. */
  compareAtPrice?: bigint;
  flashSale?: {
    id: string;
    quota: number;
    sold: number;
    endsAt: string;
    allowPromo: boolean;
  };
  delivery: DeliveryType;
  bestSeller: boolean;
  /** Maks beli per akun & per ID game tiap minggu (D-056); 0 = tanpa batas. */
  weeklyLimit: number;
  /** Tag kustom dari CMS (D-046), mis. "Hemat". */
  tag?: L10n;
  /** Ikon nominal: preset kategori atau PNG unggahan (D-046). */
  icon: ItemIconSpec;
};

/** Varian region dari game yang sama (D-047), termasuk game ini sendiri. */
export type RegionVariant = { slug: string; region: string; name: L10n; current: boolean };

/** Pop up info (CMS). `key` berubah saat isi diubah → tampil lagi untuk pembeli yang sudah menutupnya. */
export type Notice = { key: string; title: L10n; body: L10n; imageUrl?: string };

export type CheckoutGroup = {
  id: string;
  name: L10n;
  items: CheckoutItem[];
  /** Pop up saat kategori ini dipilih (CMS › Grup nominal, D-041). */
  notice?: Notice;
};

export type ProductDetail = {
  /** Tarif poin kategori (basis poin dari harga bersih). */
  pointRateBp: number;
  id: string;
  categoryId: string;
  slug: string;
  name: L10n;
  publisher: string;
  initials: string;
  art: ArtIndex;
  coverUrl?: string;
  /** Total pesanan sukses, semua region dalam satu grup (sama dengan kartu katalog). */
  successCount: number;
  region: string;
  /** Pemilih region (≥2 varian aktif dengan `regionGroup` sama), kosong bila tidak ada. */
  regions: RegionVariant[];
  regionGroup: string;
  /** Slug kategori (untuk game terkait). */
  category: string;
  /** Pop up info kategori (CMS › Kategori). `key` berubah saat isi diubah → tampil lagi. */
  categoryNotice?: Notice;
  delivery: DeliveryType;
  /** Game mendukung cek nickname lewat supplier (CHK-03). */
  idCheck: boolean;
  /** Data login dikirim lewat WhatsApp admin setelah bayar (D-055). */
  loginViaWhatsapp: boolean;
  fields: CheckoutField[];
  groups: CheckoutGroup[];
  howTo: L10n;
  terms: L10n;
  rating: { count: number; averageX10: number };
  reviews: {
    id: string;
    authorMask: string;
    rating: number;
    comment: string;
    reply: string;
    repliedAt: string | null;
    createdAt: string;
  }[];
};

const l10n = (id: string, en: string): L10n => ({ id, en: en || id });

/** Maks 2 badge "Terlaris" per game (CHK-07): ambil 2 pertama sesuai urutan tampil. */
const MAX_BEST_SELLER = 2;

const liveGame = (slug: string) => ({
  slug,
  status: "ACTIVE" as const,
  category: { active: true },
});

/** Game tampil di toko? Kueri ringan untuk layout halaman produk. */
export async function isProductLive(slug: string): Promise<boolean> {
  return (await db.game.findFirst({ where: liveGame(slug), select: { id: true } })) !== null;
}

export async function getProduct(
  slug: string,
  tier: Tier = "COMMON",
): Promise<ProductDetail | null> {
  const game = await db.game.findFirst({
    where: liveGame(slug),
    include: {
      accountSchema: true,
      category: {
        select: {
          slug: true,
          updatedAt: true,
          pointRateBp: true,
          noticeActive: true,
          noticeTitleId: true,
          noticeTitleEn: true,
          noticeId: true,
          noticeEn: true,
          noticeImageKey: true,
        },
      },
      groups: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      skus: {
        where: { active: true, prices: { some: { tier } } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: { prices: { where: { tier } } },
      },
    },
  });
  if (!game) return null;

  const fsMap = await getActiveFlashSalesByGame(game.id);
  const successCount = await db.orderLine.count({
    where: {
      order: { internal: false, status: "SUCCESS" },
      game: game.regionGroup.trim() ? { regionGroup: game.regionGroup } : { id: game.id },
    },
  });

  let best = 0;
  const groupIcon = new Map<string, ItemIconSpec>(
    game.groups.map((g) => [
      g.id,
      {
        preset: isIconPreset(g.iconPreset) ? g.iconPreset : "diamond",
        imageUrl: mediaUrl(g.iconKey) ?? null,
      },
    ]),
  );
  const toItem = (s: (typeof game.skus)[number]): CheckoutItem => {
    const baseIcon = (s.groupId && groupIcon.get(s.groupId)) || { preset: "diamond" as const };
    const icon: ItemIconSpec = {
      ...baseIcon,
      theme: itemThemeFor(
        `${s.nameId} ${s.nameEn}`,
        `${game.nameId} ${game.nameEn}`,
        s.baseQty + s.bonusQty,
      ),
      ...(s.iconKey && { imageUrl: mediaUrl(s.iconKey) ?? null }),
    };
    const isBest = s.bestSeller && best < MAX_BEST_SELLER;
    if (isBest) best += 1;
    const tierPrice = s.prices[0]!.price;
    const fs = fsMap.get(s.id);
    const onFlashSale = Boolean(fs && fs.price < tierPrice);
    return {
      id: s.id,
      code: s.code,
      name: l10n(s.nameId, s.nameEn),
      baseQty: s.baseQty,
      bonusQty: s.bonusQty,
      price: onFlashSale ? fs!.price : tierPrice,
      ...(onFlashSale && {
        compareAtPrice: tierPrice,
        flashSale: {
          id: fs!.id,
          quota: fs!.quota,
          sold: fs!.sold,
          endsAt: fs!.endsAt.toISOString(),
          allowPromo: fs!.allowPromo,
        },
      }),
      delivery: s.deliveryType,
      bestSeller: isBest,
      weeklyLimit: s.weeklyLimit,
      ...(s.tagId.trim() && { tag: l10n(s.tagId.trim(), s.tagEn.trim()) }),
      icon,
    };
  };

  const groups: CheckoutGroup[] = game.groups
    .map((g) => ({
      id: g.id,
      name: l10n(g.nameId, g.nameEn),
      // Termurah dulu, memakai harga yang tampil (termasuk flash sale) — D-062.
      items: byPrice(game.skus.filter((s) => s.groupId === g.id).map(toItem), (i) => i.price),
      ...(g.noticeActive &&
        (g.noticeId.trim() || g.noticeImageKey) && {
          notice: {
            key: `group:${g.id}:${g.updatedAt.getTime()}`,
            title: l10n(g.noticeTitleId, g.noticeTitleEn),
            body: l10n(g.noticeId, g.noticeEn),
            imageUrl: mediaUrl(g.noticeImageKey),
          },
        }),
    }))
    .filter((g) => g.items.length > 0);
  const loose = byPrice(game.skus.filter((s) => !s.groupId).map(toItem), (i) => i.price);
  if (loose.length > 0) {
    groups.push({ id: "other", name: { id: "Lainnya", en: "Other" }, items: loose });
  }
  // Tanpa satu pun SKU yang bisa dibeli, halaman produk tidak ditampilkan (sama seperti beranda).
  if (groups.length === 0) return null;

  const fields: CheckoutField[] = game.accountSchema
    ? readFields(game.accountSchema.fields).map((f) => ({
        key: f.key,
        label: l10n(f.labelId, f.labelEn),
        type: f.type,
        regex: f.regex,
        placeholder: f.placeholder,
        options: f.options
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean),
      }))
    : [];

  const reviewData = await getGameReviewsAndRating(game.id);

  const siblings = game.regionGroup.trim()
    ? await db.game.findMany({
        where: {
          regionGroup: game.regionGroup.trim(),
          status: "ACTIVE",
          category: { active: true },
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: { slug: true, region: true, nameId: true, nameEn: true },
        take: 12,
      })
    : [];
  const regions: RegionVariant[] =
    siblings.length > 1
      ? siblings.map((g) => ({
          slug: g.slug,
          region: g.region,
          name: l10n(g.nameId, g.nameEn),
          current: g.slug === game.slug,
        }))
      : [];

  return {
    id: game.id,
    categoryId: game.categoryId,
    slug: game.slug,
    name: l10n(game.nameId, game.nameEn),
    publisher: game.publisher,
    initials: game.initials,
    art: artFor(game.slug),
    coverUrl: mediaUrl(game.coverKey),
    successCount,
    region: game.region,
    regions,
    regionGroup: game.regionGroup,
    category: game.category.slug,
    pointRateBp: game.category.pointRateBp,
    ...(game.category.noticeActive &&
      (game.category.noticeId.trim() || game.category.noticeImageKey) && {
        categoryNotice: {
          key: `${game.category.slug}:${game.category.updatedAt.getTime()}`,
          title: l10n(game.category.noticeTitleId, game.category.noticeTitleEn),
          body: l10n(game.category.noticeId, game.category.noticeEn),
          imageUrl: mediaUrl(game.category.noticeImageKey),
        },
      }),
    delivery: game.deliveryType,
    idCheck: game.supportsIdCheck,
    loginViaWhatsapp: game.loginViaWhatsapp,
    fields,
    groups,
    howTo: l10n(game.howToId, game.howToEn),
    terms: l10n(game.termsId, game.termsEn),
    rating: reviewData.rating,
    reviews: reviewData.reviews.map((r) => ({
      id: r.id,
      authorMask: r.authorMask,
      rating: r.rating,
      comment: r.comment,
      reply: r.reply,
      repliedAt: r.repliedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

/** "Top up game lainnya" (CHK-23): kategori yang sama dulu, lalu sisanya; maks 6. */
export async function getRelatedProducts(
  slug: string,
  category: string,
  regionGroup: string,
  locale: Locale,
  limit = 6,
): Promise<Product[]> {
  const found = await db.game.findMany({
    where: {
      status: "ACTIVE",
      slug: { not: slug },
      category: { active: true },
      skus: { some: { active: true } },
    },
    include: { category: { select: { slug: true } } },
  });
  const rows = byDisplayName(found, locale, (g) => ({ id: g.nameId, en: g.nameEn }));
  // Region lain dari game ini sudah ada di pemilih region; game lain satu kartu per grup (D-063).
  const merged = onePerRegionGroup(
    rows.filter((g) => !regionGroup.trim() || g.regionGroup.trim() !== regionGroup.trim()),
    (g) => g,
  );
  const sorted = [
    ...merged.filter((m) => m.item.category.slug === category),
    ...merged.filter((m) => m.item.category.slug !== category),
  ];
  return sorted.slice(0, limit).map(({ item: g, variants }) => ({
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
}
