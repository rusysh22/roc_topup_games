import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { PAGE_VIEW_RETENTION_DAYS } from "../analytics/collect";
import type { Actor } from "../audit";
import { db } from "../db";
import { dbTable } from "../db-table";
import { assertCan } from "../policy";

import { resolveReportRange, wibDateString } from "./reports";

const DAY_MS = 86_400_000;
const TOP = 10;

type Count = { key: string; views: number; visitors: number };

/** Rentang yang masuk akal: awal tidak melewati akhir, paling lama sepanjang data yang disimpan. */
export function analyticsRange(fromRaw?: string, toRaw?: string, now = new Date()) {
  const r = resolveReportRange(fromRaw, toRaw, now);
  const valid = !Number.isNaN(r.from.getTime()) && !Number.isNaN(r.to.getTime()) && r.from <= r.to;
  const range = valid ? r : resolveReportRange(undefined, undefined, now);
  const oldest = new Date(range.to.getTime() + 1 - PAGE_VIEW_RETENTION_DAYS * DAY_MS);
  return range.from >= oldest ? range : { ...range, from: oldest, fromStr: wibDateString(oldest) };
}

/**
 * Analitik akses web (D-077). "Pengunjung" = browser unik per hari: sidiknya berganti tiap hari,
 * jadi orang yang datang tiga hari dihitung tiga kali. Itu harga dari tidak melacak orang.
 */
export async function getWebAnalytics(
  actor: Actor,
  opts: { from?: string; to?: string } = {},
  now = new Date(),
) {
  assertCan(actor.role, "analytics.view");
  const range = analyticsRange(opts.from, opts.to, now);
  const { from, to } = range;
  const span = to.getTime() + 1 - from.getTime();
  const prevFrom = new Date(from.getTime() - span);

  const view = dbTable("PageView");
  const inRange = Prisma.sql`"createdAt" >= ${from} AND "createdAt" <= ${to}`;
  const wib = Prisma.sql`"createdAt" + interval '7 hours'`;
  const counts = Prisma.sql`COUNT(*)::int AS views, COUNT(DISTINCT "visitorHash")::int AS visitors`;
  const top = (column: "path" | "source" | "device", limit: number) =>
    db.$queryRaw<Count[]>(Prisma.sql`
      SELECT ${Prisma.raw(`"${column}"`)} AS key, ${counts} FROM ${view}
      WHERE ${inRange} GROUP BY 1 ORDER BY views DESC, key LIMIT ${limit}`);

  // Pesanan dari sebelum kunjungan mulai dicatat tidak punya pembanding, jadi tidak ikut corong.
  const first = await db.pageView.findFirst({
    where: { createdAt: { gte: from, lte: to } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  const ordersFrom = first?.createdAt ?? to;

  const [daily, hourly, kinds, pages, sources, devices, total, prev, orders] = await Promise.all([
    db.$queryRaw<Count[]>(Prisma.sql`
      SELECT to_char(${wib}, 'YYYY-MM-DD') AS key, ${counts} FROM ${view}
      WHERE ${inRange} GROUP BY 1`),
    db.$queryRaw<Count[]>(Prisma.sql`
      SELECT to_char(${wib}, 'HH24') AS key, ${counts} FROM ${view}
      WHERE ${inRange} GROUP BY 1`),
    db.$queryRaw<Count[]>(Prisma.sql`
      SELECT "kind" AS key, ${counts} FROM ${view}
      WHERE ${inRange} GROUP BY 1 ORDER BY views DESC`),
    top("path", TOP),
    top("source", TOP),
    top("device", 3),
    db.$queryRaw<Omit<Count, "key">[]>(Prisma.sql`SELECT ${counts} FROM ${view} WHERE ${inRange}`),
    db.$queryRaw<Omit<Count, "key">[]>(Prisma.sql`
      SELECT ${counts} FROM ${view} WHERE "createdAt" >= ${prevFrom} AND "createdAt" < ${from}`),
    db.order.findMany({
      where: { internal: false, channel: "WEB", createdAt: { gte: ordersFrom, lte: to } },
      select: { paidAt: true, status: true },
    }),
  ]);

  const byDay = new Map(daily.map((d) => [d.key, d]));
  const series: { date: string; views: number; visitors: number }[] = [];
  for (let at = from.getTime(); at <= to.getTime(); at += DAY_MS) {
    const date = wibDateString(new Date(at));
    const hit = byDay.get(date);
    series.push({ date, views: hit?.views ?? 0, visitors: hit?.visitors ?? 0 });
  }
  const byHour = new Map(hourly.map((h) => [h.key, h.views]));
  const views = total[0]?.views ?? 0;
  const visitors = total[0]?.visitors ?? 0;
  const delta = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : null);

  return {
    range,
    totals: {
      views,
      visitors,
      viewsDeltaPct: delta(views, prev[0]?.views ?? 0),
      visitorsDeltaPct: delta(visitors, prev[0]?.visitors ?? 0),
    },
    series,
    hours: Array.from({ length: 24 }, (_, h) => {
      const key = String(h).padStart(2, "0");
      return { key, views: byHour.get(key) ?? 0 };
    }),
    kinds,
    pages,
    sources,
    devices,
    funnel: {
      visitors,
      product: kinds.find((k) => k.key === "PRODUCT")?.visitors ?? 0,
      orders: orders.length,
      paid: orders.filter((o) => o.paidAt !== null).length,
      success: orders.filter((o) => o.status === "SUCCESS").length,
    },
  };
}
