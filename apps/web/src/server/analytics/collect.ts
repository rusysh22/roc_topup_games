import "server-only";

import { normalizePagePath, deviceOf, isBot, sourceOf } from "@/lib/analytics/page-view";
import { visitorMac } from "@/lib/pii/crypto";
import type { Prisma } from "@/generated/prisma/client";

import { clientIp } from "../client-ip";
import { db } from "../db";

export const PAGE_VIEW_RETENTION_DAYS = 90;
const FLUSH_MS = 3_000;
const MAX_BUFFER = 2_000;

let buffer: Prisma.PageViewCreateManyInput[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

/** Tanggal WIB `YYYY-MM-DD`: sidik pengunjung berganti tiap tengah malam WIB. */
export const wibDay = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

/**
 * Terima satu kunjungan halaman. IP dan browser hanya dipakai untuk menghitung sidik harian,
 * tidak disimpan. Ditulis berkelompok agar halaman ramai tidak menambah beban database.
 */
export function collectPageView(
  headers: Headers,
  input: { path: string; referrer: string; utm: string },
  now = new Date(),
): boolean {
  const ua = headers.get("user-agent") ?? "";
  const page = normalizePagePath(input.path);
  if (!page || isBot(ua) || buffer.length >= MAX_BUFFER) return false;
  buffer.push({
    path: page.path,
    kind: page.kind,
    locale: input.path.slice(1, 3).toLowerCase(),
    visitorHash: visitorMac(`${wibDay(now)}|${clientIp(headers)}|${ua}`),
    source: sourceOf(input.utm, input.referrer, headers.get("host") ?? ""),
    device: deviceOf(ua),
    createdAt: now,
  });
  timer ??= setTimeout(() => {
    timer = null;
    flushPageViews().catch((err) => console.error("page views:", err));
  }, FLUSH_MS);
  timer.unref?.();
  return true;
}

export async function flushPageViews(): Promise<number> {
  const data = buffer;
  buffer = [];
  if (data.length === 0) return 0;
  return (await db.pageView.createMany({ data })).count;
}
