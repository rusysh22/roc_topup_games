import "server-only";

import type { ComboOption } from "@/components/cms/combobox";
import { db } from "@/server/db";

/** Opsi Combobox form game (kategori & skema input akun). */
export async function gameFormOptions(): Promise<{
  categories: ComboOption[];
  schemas: ComboOption[];
}> {
  const [categories, schemas] = await Promise.all([
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }] }),
    db.accountSchema.findMany({ orderBy: { name: "asc" } }),
  ]);
  return {
    categories: categories.map((c) => ({ value: c.id, label: c.nameId, hint: c.slug })),
    schemas: schemas.map((s) => ({ value: s.id, label: s.name })),
  };
}
