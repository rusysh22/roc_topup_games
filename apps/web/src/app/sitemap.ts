import type { MetadataRoute } from "next";

import { siteBaseUrl } from "@/lib/seo";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteBaseUrl();
  const now = new Date();

  const staticPaths = [
    "",
    "/games",
    "/price-list",
    "/promo",
    "/articles",
    "/help",
    "/track",
    "/contact",
  ];
  const [games, pages, articles] = await Promise.all([
    db.game
      .findMany({
        where: { status: "ACTIVE", category: { active: true } },
        select: { slug: true, updatedAt: true },
        orderBy: [{ sortOrder: "asc" }],
      })
      .catch(() => []),
    db.cmsPage
      .findMany({
        where: { status: "ACTIVE" },
        select: { slug: true, updatedAt: true },
      })
      .catch(() => []),
    db.article
      .findMany({
        where: { status: "ACTIVE", publishedAt: { lte: now } },
        select: { slug: true, updatedAt: true },
        orderBy: { publishedAt: "desc" },
        take: 500,
      })
      .catch(() => []),
  ]);

  const entries: MetadataRoute.Sitemap = [];

  for (const p of staticPaths) {
    entries.push({
      url: `${base}/id${p}`,
      lastModified: now,
      changeFrequency: p === "" || p === "/promo" ? "hourly" : "daily",
      priority: p === "" ? 1.0 : 0.8,
      alternates: {
        languages: {
          id: `${base}/id${p}`,
          en: `${base}/en${p}`,
        },
      },
    });
  }

  for (const g of games) {
    entries.push({
      url: `${base}/id/topup/${g.slug}`,
      lastModified: g.updatedAt,
      changeFrequency: "daily",
      priority: 0.9,
      alternates: {
        languages: {
          id: `${base}/id/topup/${g.slug}`,
          en: `${base}/en/topup/${g.slug}`,
        },
      },
    });
  }

  for (const pg of pages) {
    entries.push({
      url: `${base}/id/page/${pg.slug}`,
      lastModified: pg.updatedAt,
      changeFrequency: "monthly",
      priority: 0.5,
      alternates: {
        languages: {
          id: `${base}/id/page/${pg.slug}`,
          en: `${base}/en/page/${pg.slug}`,
        },
      },
    });
  }

  for (const a of articles) {
    entries.push({
      url: `${base}/id/articles/${a.slug}`,
      lastModified: a.updatedAt,
      changeFrequency: "weekly",
      priority: 0.6,
      alternates: {
        languages: {
          id: `${base}/id/articles/${a.slug}`,
          en: `${base}/en/articles/${a.slug}`,
        },
      },
    });
  }

  return entries;
}
