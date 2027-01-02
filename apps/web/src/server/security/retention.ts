import "server-only";

import { PAGE_VIEW_RETENTION_DAYS } from "../analytics/collect";
import { db } from "../db";

/** Trigger database menolak menghapus riwayat keamanan yang lebih muda dari 90 hari. */
const SECURITY_RETENTION_DAYS = 180;

/** Bersihkan data kunjungan (90 hari) & riwayat keamanan (180 hari) agar tidak menumpuk. */
export async function cleanOldHistory(
  now = new Date(),
): Promise<{ pageViews: number; securityEvents: number }> {
  const before = (days: number) => new Date(now.getTime() - days * 86_400_000);
  const views = await db.pageView.deleteMany({
    where: { createdAt: { lt: before(PAGE_VIEW_RETENTION_DAYS) } },
  });
  const events = await db.securityEvent.deleteMany({
    where: { lastSeen: { lt: before(SECURITY_RETENTION_DAYS) } },
  });
  return { pageViews: views.count, securityEvents: events.count };
}
