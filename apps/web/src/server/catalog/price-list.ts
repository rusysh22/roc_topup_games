import "server-only";

import type { PriceTier } from "@/generated/prisma/enums";

import { byPrice } from "@/lib/catalog-order";

import { db } from "../db";
import { mediaUrl } from "../storage";

/**
 * Daftar harga publik (feedback klien, OI-18) & katalog API reseller.
 * Hanya game ACTIVE di kategori aktif, SKU aktif. Harga = harga tier tersimpan (Rupiah bigint).
 */

export type PriceListGame = { slug: string; name: { id: string; en: string }; category: string };

export type PriceListRow = {
  code: string;
  name: { id: string; en: string };
  group: { id: string; en: string };
  prices: Partial<Record<PriceTier, bigint>>;
};

export async function listPriceListGames(): Promise<PriceListGame[]> {
  const games = await db.game.findMany({
    where: { status: "ACTIVE", category: { active: true }, skus: { some: { active: true } } },
    orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
    select: {
      slug: true,
      nameId: true,
      nameEn: true,
      category: { select: { nameId: true } },
    },
  });
  return games.map((g) => ({
    slug: g.slug,
    name: { id: g.nameId, en: g.nameEn || g.nameId },
    category: g.category.nameId,
  }));
}

export async function getGamePriceList(slug: string) {
  const game = await db.game.findFirst({
    where: { slug, status: "ACTIVE", category: { active: true } },
    select: {
      id: true,
      slug: true,
      nameId: true,
      nameEn: true,
      publisher: true,
      initials: true,
      iconKey: true,
      coverKey: true,
      skus: {
        where: { active: true },
        orderBy: [{ group: { sortOrder: "asc" } }, { sortOrder: "asc" }, { baseQty: "asc" }],
        select: {
          code: true,
          nameId: true,
          nameEn: true,
          group: { select: { nameId: true, nameEn: true } },
          prices: { select: { tier: true, price: true } },
        },
      },
    },
  });
  if (!game) return null;
  // Satu tabel: semua nominal dari harga umum termurah, lintas grup (D-062).
  const sorted = byPrice(game.skus, (s) => s.prices.find((p) => p.tier === "COMMON")?.price);
  const rows: PriceListRow[] = sorted.map((s) => ({
    code: s.code,
    name: { id: s.nameId, en: s.nameEn || s.nameId },
    group: { id: s.group?.nameId ?? "", en: s.group?.nameEn || s.group?.nameId || "" },
    prices: Object.fromEntries(s.prices.map((p) => [p.tier, p.price])),
  }));
  return {
    slug: game.slug,
    name: { id: game.nameId, en: game.nameEn || game.nameId },
    publisher: game.publisher,
    initials: game.initials,
    iconUrl: mediaUrl(game.iconKey ?? game.coverKey),
    rows,
  };
}
