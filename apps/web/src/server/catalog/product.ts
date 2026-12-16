import "server-only";

import type { ArtIndex, L10n, Product } from "@/components/store/types";

import { db } from "../db";
import { mediaUrl } from "../storage";

import { readFields } from "./account-schemas";
import { artFor } from "./storefront";

/**
 * Data halaman produk/checkout (02 §6.3) dari DB. Hanya data publik: game ACTIVE di kategori
 * aktif, SKU aktif yang punya harga untuk tier pembeli. Tanpa login (Batch 04) tier = PUBLIC.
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
  /** Harga final tier pembeli, bigint Rupiah. */
  price: bigint;
  delivery: DeliveryType;
  bestSeller: boolean;
};

export type CheckoutGroup = { id: string; name: L10n; items: CheckoutItem[] };

export type ProductDetail = {
  slug: string;
  name: L10n;
  publisher: string;
  initials: string;
  art: ArtIndex;
  coverUrl?: string;
  region: string;
  /** Slug kategori (untuk game terkait). */
  category: string;
  delivery: DeliveryType;
  /** Game mendukung cek nickname lewat supplier (CHK-03). */
  idCheck: boolean;
  fields: CheckoutField[];
  groups: CheckoutGroup[];
  howTo: L10n;
  terms: L10n;
};

type Tier = "PUBLIC" | "MEMBER" | "RESELLER";

const l10n = (id: string, en: string): L10n => ({ id, en: en || id });

/** Maks 2 badge "Terlaris" per game (CHK-07): ambil 2 pertama sesuai urutan tampil. */
const MAX_BEST_SELLER = 2;

export async function getProduct(
  slug: string,
  tier: Tier = "PUBLIC",
): Promise<ProductDetail | null> {
  const game = await db.game.findFirst({
    where: { slug, status: "ACTIVE", category: { active: true } },
    include: {
      accountSchema: true,
      category: { select: { slug: true } },
      groups: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      skus: {
        where: { active: true, prices: { some: { tier } } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: { prices: { where: { tier } } },
      },
    },
  });
  if (!game) return null;

  let best = 0;
  const toItem = (s: (typeof game.skus)[number]): CheckoutItem => {
    const isBest = s.bestSeller && best < MAX_BEST_SELLER;
    if (isBest) best += 1;
    return {
      id: s.id,
      code: s.code,
      name: l10n(s.nameId, s.nameEn),
      baseQty: s.baseQty,
      bonusQty: s.bonusQty,
      price: s.prices[0]!.price,
      delivery: s.deliveryType,
      bestSeller: isBest,
    };
  };

  const groups: CheckoutGroup[] = game.groups
    .map((g) => ({
      id: g.id,
      name: l10n(g.nameId, g.nameEn),
      items: game.skus.filter((s) => s.groupId === g.id).map(toItem),
    }))
    .filter((g) => g.items.length > 0);
  const loose = game.skus.filter((s) => !s.groupId).map(toItem);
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

  return {
    slug: game.slug,
    name: l10n(game.nameId, game.nameEn),
    publisher: game.publisher,
    initials: game.initials,
    art: artFor(game.slug),
    coverUrl: mediaUrl(game.coverKey),
    region: game.region,
    category: game.category.slug,
    delivery: game.deliveryType,
    idCheck: game.supportsIdCheck,
    fields,
    groups,
    howTo: l10n(game.howToId, game.howToEn),
    terms: l10n(game.termsId, game.termsEn),
  };
}

/** "Top up game lainnya" (CHK-23): kategori yang sama dulu, lalu sisanya; maks 6. */
export async function getRelatedProducts(
  slug: string,
  category: string,
  limit = 6,
): Promise<Product[]> {
  const rows = await db.game.findMany({
    where: {
      status: "ACTIVE",
      slug: { not: slug },
      category: { active: true },
      skus: { some: { active: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
    include: { category: { select: { slug: true } } },
  });
  const sorted = [
    ...rows.filter((g) => g.category.slug === category),
    ...rows.filter((g) => g.category.slug !== category),
  ];
  return sorted.slice(0, limit).map((g) => ({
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
