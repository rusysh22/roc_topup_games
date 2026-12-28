import "server-only";

import { maskBuyer, minutesBetween, type RecentTransaction } from "@/lib/recent-transactions";

import { db } from "../db";
import { getStoreSettings } from "../settings";

/**
 * 10 order SUCCESS terakhir untuk beranda. Hanya tampil bila total transaksi sukses sudah
 * mencapai ambang kepercayaan yang sama dengan HOME-07 (`home.trustMinTransactions`), supaya
 * toko baru tidak menampilkan daftar yang hampir kosong. Data nyata saja (04 DON'T #9).
 */
export async function listRecentTransactions(
  limit = 10,
  now = new Date(),
): Promise<RecentTransaction[]> {
  const settings = await getStoreSettings();
  const total = await db.order.count({ where: { internal: false, status: "SUCCESS" } });
  if (total < settings.homeTrustMinTransactions) return [];

  const rows = await db.order.findMany({
    where: { internal: false, status: "SUCCESS", completedAt: { not: null } },
    orderBy: { completedAt: "desc" },
    take: limit,
    select: {
      completedAt: true,
      phone: true,
      user: { select: { name: true } },
      lines: {
        take: 1,
        select: {
          nickname: true,
          gameNameId: true,
          gameNameEn: true,
          skuNameId: true,
          skuNameEn: true,
          game: { select: { slug: true } },
        },
      },
    },
  });

  return rows.flatMap((row) => {
    const line = row.lines[0];
    if (!line || !row.completedAt) return [];
    return [
      {
        buyer: maskBuyer({ userName: row.user?.name, nickname: line.nickname, phone: row.phone }),
        gameSlug: line.game.slug,
        gameName: { id: line.gameNameId, en: line.gameNameEn || line.gameNameId },
        skuName: { id: line.skuNameId, en: line.skuNameEn || line.skuNameId },
        minutesAgo: minutesBetween(row.completedAt, now),
      },
    ];
  });
}
