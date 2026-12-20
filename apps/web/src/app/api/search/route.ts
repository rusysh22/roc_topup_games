import { NextResponse, type NextRequest } from "next/server";

import { searchStoreGames } from "@/server/catalog/search";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? "";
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
