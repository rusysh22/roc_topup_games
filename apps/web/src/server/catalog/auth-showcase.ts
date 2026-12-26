import "server-only";

import { db } from "../db";
import { mediaUrl } from "../storage";

export type AuthShowcase = {
  /** Gambar banner CMS aktif pertama (latar panel kiri); null = pola grid saja. */
  backdropUrl: string | null;
  /** Sampul game aktif (maks 6) untuk mozaik panel kiri. */
  games: { slug: string; name: string; nameEn: string; initials: string; coverUrl: string }[];
};

/**
 * Aset panel visual halaman auth. Seluruhnya dari CMS (banner + sampul game), jadi klien
 * mengganti tampilan tanpa deploy. Gagal baca DB → panel tetap tampil tanpa gambar.
 */
export async function getAuthShowcase(now = new Date()): Promise<AuthShowcase> {
  try {
    const [banner, games] = await Promise.all([
      db.banner.findFirst({
        where: {
          status: "ACTIVE",
          imageKey: { not: null },
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
          ],
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        select: { imageKey: true },
      }),
      db.game.findMany({
        where: { status: "ACTIVE", coverKey: { not: null }, category: { active: true } },
        orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
        select: { slug: true, nameId: true, nameEn: true, initials: true, coverKey: true },
        take: 12,
      }),
    ]);
    return {
      backdropUrl: mediaUrl(banner?.imageKey) ?? null,
      games: games.flatMap((g) => {
        const coverUrl = mediaUrl(g.coverKey);
        return coverUrl
          ? [
              {
                slug: g.slug,
                name: g.nameId,
                nameEn: g.nameEn || g.nameId,
                initials: g.initials,
                coverUrl,
              },
            ]
          : [];
      }),
    };
  } catch {
    return { backdropUrl: null, games: [] };
  }
}
