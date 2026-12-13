import "server-only";

import { db } from "@/server/db";

import type { SkuOptions } from "./sku-values";

export async function skuFormOptions(): Promise<SkuOptions> {
  const [games, groups, suppliers] = await Promise.all([
    db.game.findMany({
      select: { id: true, nameId: true, slug: true },
      orderBy: { nameId: "asc" },
    }),
    db.skuGroup.findMany({
      select: { id: true, nameId: true, gameId: true },
      orderBy: [{ sortOrder: "asc" }],
    }),
    db.supplier.findMany({
      where: { active: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return {
    games: games.map((g) => ({ value: g.id, label: g.nameId, hint: g.slug })),
    groups: groups.map((g) => ({ value: g.id, label: g.nameId, gameId: g.gameId })),
    suppliers: suppliers.map((s) => ({ value: s.id, label: s.name, hint: s.code })),
  };
}
