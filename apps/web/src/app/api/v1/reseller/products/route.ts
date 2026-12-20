import { readFields } from "@/server/catalog/account-schemas";
import { db } from "@/server/db";
import { apiJson, withApiCaller } from "@/server/reseller/api-http";

/**
 * GET /api/v1/reseller/products[?game=slug] — katalog harga tier RESELLER + field akun wajib.
 */
export async function GET(req: Request) {
  const auth = await withApiCaller(req);
  if ("response" in auth) return auth.response;
  const game = new URL(req.url).searchParams.get("game")?.trim() || undefined;

  const games = await db.game.findMany({
    where: {
      status: "ACTIVE",
      category: { active: true },
      ...(game && { slug: game }),
      skus: { some: { active: true, prices: { some: { tier: "RESELLER" } } } },
    },
    orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
    select: {
      slug: true,
      nameId: true,
      nameEn: true,
      accountSchema: { select: { fields: true } },
      skus: {
        where: { active: true, prices: { some: { tier: "RESELLER" } } },
        orderBy: [{ sortOrder: "asc" }, { baseQty: "asc" }],
        select: {
          code: true,
          nameId: true,
          nameEn: true,
          deliveryType: true,
          prices: { where: { tier: "RESELLER" }, select: { price: true } },
        },
      },
    },
  });

  return apiJson({
    success: true,
    data: games.map((g) => ({
      game: g.slug,
      name: g.nameEn || g.nameId,
      name_id: g.nameId,
      account_fields: g.accountSchema
        ? readFields(g.accountSchema.fields).map((f) => ({
            key: f.key,
            type: f.type,
            label: f.labelEn || f.labelId,
            options: f.options
              .split(",")
              .map((o) => o.trim())
              .filter(Boolean),
          }))
        : [],
      products: g.skus.map((s) => ({
        sku: s.code,
        name: s.nameEn || s.nameId,
        name_id: s.nameId,
        delivery: s.deliveryType,
        price: s.prices[0]?.price.toString() ?? null,
      })),
    })),
  });
}
