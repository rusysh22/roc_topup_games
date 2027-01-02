import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import type { PriceTier } from "@/generated/prisma/enums";
import { db } from "@/server/db";
import { getActiveFlashSalesByGame } from "@/server/promo/flash-sale";
import { validateAndQuotePromo } from "@/server/promo/promo";
import { limitRequest } from "@/server/security/limit-request";
import { currentUser } from "@/server/user-session";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  code: z.string().trim().min(1).max(40),
  game: z.string().trim().min(1).max(80),
  sku: z.string().trim().min(1).max(64),
  method: z.string().trim().max(32).optional(),
  whatsapp: z.string().trim().max(24).optional(),
  email: z.string().trim().max(254).optional(),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest) {
  const limit = limitRequest(req, "promo-check", 30, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED" },
      { status: 429, headers: NO_STORE },
    );
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "BAD_REQUEST" },
      { status: 400, headers: NO_STORE },
    );
  }

  const viewer = await currentUser().catch(() => null);
  let tier: PriceTier = "COMMON";
  if (viewer) {
    const dbUser = await db.user.findUnique({ where: { id: viewer.id }, select: { tier: true } });
    if (dbUser) tier = dbUser.tier;
  }

  const game = await db.game.findFirst({
    where: { slug: parsed.data.game, status: "ACTIVE", category: { active: true } },
    select: { id: true, categoryId: true },
  });
  if (!game) {
    return NextResponse.json({ ok: false, code: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  }

  const sku = await db.sku.findFirst({
    where: { code: parsed.data.sku, gameId: game.id, active: true },
    include: { prices: { where: { tier }, take: 1 } },
  });
  const tierPrice = sku?.prices[0]?.price;
  if (!sku || tierPrice === undefined) {
    return NextResponse.json(
      { ok: false, code: "SKU_NOT_FOUND" },
      { status: 400, headers: NO_STORE },
    );
  }

  const now = new Date();
  const fsMap = await getActiveFlashSalesByGame(game.id, now);
  const activeFs = fsMap.get(sku.id);
  const hasFlashSale = Boolean(activeFs && activeFs.price < tierPrice);
  const subtotal = hasFlashSale ? activeFs!.price : tierPrice;

  const quote = await validateAndQuotePromo(db, {
    code: parsed.data.code,
    subtotal,
    categoryId: game.categoryId,
    gameId: game.id,
    skuId: sku.id,
    methodCode: parsed.data.method || undefined,
    tier,
    userId: viewer?.id,
    phone: parsed.data.whatsapp || undefined,
    email: parsed.data.email || undefined,
    hasFlashSale,
    now,
  });

  if (!quote.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: quote.code,
        ...(quote.minSubtotal !== undefined && { minSubtotal: quote.minSubtotal.toString() }),
      },
      { status: 400, headers: NO_STORE },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      code: quote.code,
      discount: quote.discount.toString(),
      description: quote.description,
    },
    { status: 200, headers: NO_STORE },
  );
}
