import "server-only";

import type { Product } from "@/components/store/types";

import type { Locale } from "@/i18n/config";
import { byDisplayName, onePerRegionGroup } from "@/lib/catalog-order";

import { db } from "../db";
import { mediaUrl } from "../storage";

import { artFor } from "./storefront";

const l10n = (id: string, en: string) => ({ id, en: en || id });

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = dp[j]!;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j]! + 1, dp[j - 1]! + 1, prev + cost);
      prev = cur;
    }
  }
  return dp[b.length]!;
}

/**
 * Skor kemiripan CAT-01/02: cocokkan slug, nama ID/EN, publisher, dan `SearchAlias`,
 * termasuk toleransi salah ketik (jarak Levenshtein <= 2 per token).
 */
function matchScore(qLower: string, candidates: string[], aliases: string[]): number {
  if (!qLower) return 1;
  for (const a of aliases) {
    if (a === qLower) return 100;
    if (a.startsWith(qLower)) return 90;
    if (a.includes(qLower)) return 75;
  }
  for (const c of candidates) {
    if (c === qLower) return 95;
    if (c.startsWith(qLower)) return 85;
    if (c.includes(qLower)) return 70;
  }
  const tokens = [...aliases, ...candidates]
    .flatMap((c) => c.split(/[\s\-_:]+/))
    .filter((t) => t.length >= 2);
  const qTokens = qLower.split(/\s+/).filter(Boolean);

  for (const qt of qTokens) {
    const maxDist = qt.length >= 5 ? 2 : qt.length >= 3 ? 1 : 0;
    if (maxDist === 0) continue;
    for (const tok of tokens) {
      if (tok.startsWith(qt)) return 65;
      if (Math.abs(tok.length - qt.length) <= maxDist && levenshtein(qt, tok) <= maxDist) {
        return 50 - levenshtein(qt, tok) * 5;
      }
    }
  }
  return 0;
}

export type GameSort = "popular" | "az" | "newest";

export async function searchStoreGames(opts: {
  q?: string;
  category?: string;
  /** Bahasa untuk urutan abjad (`az`). */
  locale?: Locale;
  sort?: GameSort;
  limit?: number;
  offset?: number;
}): Promise<{
  items: (Product & { categoryName: { id: string; en: string }; orderCount: number })[];
  total: number;
}> {
  const qLower = (opts.q ?? "").trim().toLowerCase();
  const since30d = new Date(Date.now() - 30 * 86_400_000);

  const games = await db.game.findMany({
    where: {
      status: "ACTIVE",
      category: {
        active: true,
        ...(opts.category ? { slug: opts.category } : {}),
      },
      skus: { some: { active: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    include: {
      category: { select: { slug: true, nameId: true, nameEn: true } },
      searchAliases: { select: { alias: true } },
      _count: {
        select: {
          orderLines: {
            where: {
              order: {
                status: { in: ["PAID", "PROCESSING", "MANUAL_QUEUE", "SUCCESS"] },
                createdAt: { gte: since30d },
              },
            },
          },
        },
      },
    },
  });

  // Urut abjad dulu: sort di bawah stabil, jadi nilai yang sama tetap menurut abjad.
  const scored = byDisplayName(games, opts.locale ?? "id", (g) => ({ id: g.nameId, en: g.nameEn }))
    .map((g) => {
      const candidates = [
        g.nameId.toLowerCase(),
        g.nameEn.toLowerCase(),
        g.slug.toLowerCase(),
        g.publisher.toLowerCase(),
      ].filter(Boolean);
      const aliases = g.searchAliases.map((a) => a.alias.toLowerCase());
      const score = matchScore(qLower, candidates, aliases);
      return { g, score };
    })
    .filter((x) => !qLower || x.score > 0);

  // Satu entri per game (D-063). Saat mencari, varian yang paling cocok yang mewakili, jadi
  // "malaysia" langsung membuka region Malaysia.
  const entries = onePerRegionGroup(scored, (x) => x.g).map(({ item, variants }) => {
    const top = Math.max(...variants.map((v) => v.score));
    const pick = item.score === top ? item : variants.find((v) => v.score === top)!;
    const exact = qLower && variants.length > 1 && pick !== item;
    return {
      ...pick,
      orders: variants.reduce((sum, v) => sum + v.g._count.orderLines, 0),
      regionCount: exact ? 1 : variants.length,
    };
  });

  entries.sort((a, b) => {
    if (qLower && b.score !== a.score) return b.score - a.score;
    const sort = opts.sort ?? "popular";
    if (sort === "az") return 0;
    if (sort === "newest") return b.g.createdAt.getTime() - a.g.createdAt.getTime();
    if (b.orders !== a.orders) return b.orders - a.orders;
    return a.g.sortOrder - b.g.sortOrder;
  });

  const offset = Math.max(0, opts.offset ?? 0);
  const limit = Math.max(1, opts.limit ?? entries.length);
  const sliced = entries.slice(offset, offset + limit);

  return {
    total: entries.length,
    items: sliced.map(({ g, orders, regionCount }) => ({
      regionCount,
      slug: g.slug,
      name: g.nameId,
      nameEn: g.nameEn || undefined,
      publisher: g.publisher,
      initials: g.initials,
      art: artFor(g.slug),
      coverUrl: mediaUrl(g.coverKey),
      region: g.region || undefined,
      category: g.category.slug,
      categoryName: l10n(g.category.nameId, g.category.nameEn),
      orderCount: orders,
    })),
  };
}
