import "server-only";

import type { L10n } from "@/components/store/types";

import { db } from "../db";
import { mediaUrl } from "../storage";

import { listPublicPromos, readPromoScope } from "./promo";

/**
 * Kartu kode promo di beranda (feedback klien Maple, D-043) — pengganti blok flash sale.
 * S&K disusun OTOMATIS dari aturan promo yang sudah diisi admin (min. belanja, maks. diskon,
 * periode, kuota per akun, metode, game) + deskripsi, jadi admin tidak menulis S&K dua kali.
 * `games` = game tujuan tombol "Top up sekarang" (kode ikut di URL `?promo=` → terpasang otomatis).
 */
export type HomePromo = {
  code: string;
  description: L10n;
  type: "FLAT" | "PERCENT";
  /** FLAT = Rupiah; PERCENT = basis poin (1000 = 10%). */
  value: bigint;
  maxDiscount: bigint;
  minSubtotal: bigint;
  endsAt: string | null;
  /** Hitung mundur diaktifkan admin (default tidak). */
  showCountdown: boolean;
  quotaPerUser: number;
  /** Sisa & total kuota global; `null` = tanpa batas atau disembunyikan admin. */
  stock: { left: number; total: number } | null;
  /** Gambar kartu dari CMS; kosong = sampul game. */
  imageUrl?: string;
  newUserOnly: boolean;
  allowWithFlashSale: boolean;
  methods: L10n[];
  /** Promo dibatasi ke game/kategori tertentu (false = semua game). */
  scoped: boolean;
  games: { slug: string; name: L10n; publisher: string; coverUrl?: string }[];
};

const MAX_PROMOS = 6;
const MAX_GAMES = 8;

const l10n = (id: string, en: string): L10n => ({ id, en: en || id });

export async function listHomePromos(now = new Date()): Promise<HomePromo[]> {
  const rows = (await listPublicPromos(now)).filter((p) => {
    // Promo khusus reseller tidak dipajang ke publik.
    const tiers = readPromoScope(p.scope).tiers;
    return !tiers?.length || tiers.includes("COMMON");
  });
  if (rows.length === 0) return [];
  const promos = rows.slice(0, MAX_PROMOS);

  const methodCodes = [
    ...new Set(promos.flatMap((p) => readPromoScope(p.scope).methodCodes ?? [])),
  ];
  const methods = methodCodes.length
    ? await db.paymentMethod.findMany({
        where: { code: { in: methodCodes } },
        select: { code: true, nameId: true, nameEn: true },
      })
    : [];
  const methodName = new Map(methods.map((m) => [m.code, l10n(m.nameId, m.nameEn)]));

  return Promise.all(
    promos.map(async (p): Promise<HomePromo> => {
      const scope = readPromoScope(p.scope);
      let gameIds = scope.gameIds?.length ? scope.gameIds : undefined;
      if (!gameIds && scope.skuIds?.length) {
        const skus = await db.sku.findMany({
          where: { id: { in: scope.skuIds } },
          select: { gameId: true },
        });
        gameIds = [...new Set(skus.map((s) => s.gameId))];
      }
      const games = await db.game.findMany({
        where: {
          status: "ACTIVE",
          category: { active: true },
          ...(gameIds && { id: { in: gameIds } }),
          ...(scope.categoryIds?.length && { categoryId: { in: scope.categoryIds } }),
        },
        orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
        take: MAX_GAMES,
        select: { slug: true, nameId: true, nameEn: true, publisher: true, coverKey: true },
      });
      return {
        code: p.code,
        description: l10n(p.descriptionId, p.descriptionEn),
        type: p.type,
        value: p.value,
        maxDiscount: p.maxDiscount,
        minSubtotal: p.minSubtotal,
        endsAt: p.endsAt?.toISOString() ?? null,
        showCountdown: p.showCountdown,
        quotaPerUser: p.quotaPerUser,
        stock:
          p.showStock && p.quotaTotal > 0
            ? { left: Math.max(0, p.quotaTotal - p.quotaUsed), total: p.quotaTotal }
            : null,
        imageUrl: mediaUrl(p.imageKey),
        newUserOnly: p.newUserOnly,
        allowWithFlashSale: p.allowWithFlashSale,
        methods: (scope.methodCodes ?? []).flatMap((c) => {
          const name = methodName.get(c);
          return name ? [name] : [];
        }),
        scoped: Boolean(gameIds || scope.categoryIds?.length),
        games: games.map((g) => ({
          slug: g.slug,
          name: l10n(g.nameId, g.nameEn),
          publisher: g.publisher,
          coverUrl: mediaUrl(g.coverKey),
        })),
      };
    }),
  );
}
