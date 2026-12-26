import { NextResponse, type NextRequest } from "next/server";

import { searchStoreGames } from "@/server/catalog/search";
import { clientIp, rateLimit } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ip = clientIp(req.headers);
  const limit = rateLimit(`search:${ip}`, 60, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { status: "RATE_LIMITED" },
      {
        status: 429,
        headers: { "cache-control": "no-store", "retry-after": String(limit.retryAfterSec) },
      },
    );
  }
  const q = req.nextUrl.searchParams.get("q") ?? "";
  // Saran pop up pencarian (R12): game terpopuler 30 hari untuk diputar bergantian.
  if (req.nextUrl.searchParams.get("suggest") === "1") {
    const { items } = await searchStoreGames({ sort: "popular", limit: 12 });
    return NextResponse.json(
      {
        items: items.map((g) => ({
          slug: g.slug,
          name: g.name,
          nameEn: g.nameEn ?? "",
          initials: g.initials,
          coverUrl: g.coverUrl ?? "",
          categoryName: g.categoryName,
          publisher: g.publisher ?? "",
        })),
      },
      { headers: { "cache-control": "public, max-age=60" } },
    );
  }
  if (!q.trim()) {
    return NextResponse.json({ items: [] }, { headers: { "cache-control": "no-store" } });
  }
  const { items } = await searchStoreGames({ q, sort: "popular", limit: 8 });
  return NextResponse.json(
    {
      items: items.map((g) => ({
        slug: g.slug,
        name: g.name,
        nameEn: g.nameEn ?? "",
        initials: g.initials,
        coverUrl: g.coverUrl ?? "",
        categoryName: g.categoryName,
      })),
    },
    { headers: { "cache-control": "public, max-age=30" } },
  );
}
