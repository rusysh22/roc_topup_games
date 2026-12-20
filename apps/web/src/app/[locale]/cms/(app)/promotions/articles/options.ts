import "server-only";

import type { ComboOption } from "@/components/cms/combobox";
import { db } from "@/server/db";

export async function articleGameOptions(): Promise<ComboOption[]> {
  const games = await db.game.findMany({
    select: { id: true, nameId: true, slug: true },
    orderBy: { nameId: "asc" },
  });
  return games.map((g) => ({ value: g.id, label: g.nameId, hint: g.slug }));
}
