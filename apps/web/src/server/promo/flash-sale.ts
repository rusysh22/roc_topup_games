import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { isIconPreset, type ItemIconSpec } from "@/lib/item-icons";
import { itemThemeFor } from "@/lib/item-theme";

import { db, type Tx } from "../db";
import { mediaUrl } from "../storage";

function safeSchema(): string {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  return schema;
}

export type ActiveFlashSaleItem = {
  id: string;
  title: string;
  skuId: string;
  skuCode: string;
  skuName: { id: string; en: string };
  gameId: string;
  gameSlug: string;
  gameName: { id: string; en: string };
  price: bigint;
  compareAt: bigint;
  quota: number;
  sold: number;
  stockLeft: number;
  startsAt: Date;
  endsAt: Date;
  allowPromo: boolean;
  /** Gambar nominal, sama dengan kartu di halaman top up: SKU → grup → otomatis per mata uang. */
  icon: ItemIconSpec;
  qty: number;
};

/** Daftar flash sale aktif yang masih memiliki kuota (untuk strip beranda & halaman /promo). */
export async function listActiveFlashSales(now = new Date()): Promise<ActiveFlashSaleItem[]> {
  const rows = await db.flashSale.findMany({
    where: {
      active: true,
      startsAt: { lte: now },
      endsAt: { gt: now },
      sku: {
        active: true,
        game: { status: "ACTIVE", category: { active: true } },
      },
    },
    orderBy: [{ endsAt: "asc" }, { createdAt: "asc" }],
    include: {
      sku: {
        include: {
          game: { select: { id: true, slug: true, nameId: true, nameEn: true } },
          prices: { where: { tier: "COMMON" }, take: 1 },
          group: { select: { iconPreset: true, iconKey: true } },
        },
      },
    },
  });

  return rows
    .filter((r) => r.sold < r.quota)
    .map((r) => ({
      id: r.id,
      title: r.title,
      skuId: r.skuId,
      skuCode: r.sku.code,
      skuName: { id: r.sku.nameId, en: r.sku.nameEn || r.sku.nameId },
      gameId: r.sku.game.id,
      gameSlug: r.sku.game.slug,
      gameName: { id: r.sku.game.nameId, en: r.sku.game.nameEn || r.sku.game.nameId },
      price: r.price,
      compareAt: r.sku.prices[0]?.price ?? r.price,
      quota: r.quota,
      sold: r.sold,
      stockLeft: Math.max(0, r.quota - r.sold),
      startsAt: r.startsAt,
      endsAt: r.endsAt,
      allowPromo: r.allowPromo,
      icon: {
        preset:
          r.sku.group && isIconPreset(r.sku.group.iconPreset) ? r.sku.group.iconPreset : "diamond",
        theme: itemThemeFor(
          `${r.sku.nameId} ${r.sku.nameEn}`,
          `${r.sku.game.nameId} ${r.sku.game.nameEn}`,
          r.sku.baseQty + r.sku.bonusQty,
        ),
        imageUrl: mediaUrl(r.sku.iconKey ?? r.sku.group?.iconKey) ?? null,
      },
      qty: r.sku.baseQty + r.sku.bonusQty,
    }));
}

/** Cari flash sale aktif per SKU ID untuk suatu game (dipakai halaman produk & createOrder). */
export async function getActiveFlashSalesByGame(
  gameId: string,
  now = new Date(),
  client: Pick<typeof db, "flashSale"> = db,
) {
  const rows = await client.flashSale.findMany({
    where: {
      active: true,
      startsAt: { lte: now },
      endsAt: { gt: now },
      sku: { gameId, active: true },
    },
    orderBy: [{ price: "asc" }, { createdAt: "asc" }],
  });

  const map = new Map<
    string,
    { id: string; price: bigint; quota: number; sold: number; endsAt: Date; allowPromo: boolean }
  >();
  for (const r of rows) {
    if (r.sold >= r.quota) continue;
    if (!map.has(r.skuId)) {
      map.set(r.skuId, {
        id: r.id,
        price: r.price,
        quota: r.quota,
        sold: r.sold,
        endsAt: r.endsAt,
        allowPromo: r.allowPromo,
      });
    }
  }
  return map;
}

/**
 * Reservasi 1 unit kuota flash sale secara atomik di SQL: aman terhadap checkout paralel
 * (constraint DB `"sold" <= "quota"` + `WHERE "sold" + qty <= "quota"`).
 */
export async function reserveFlashSaleTx(
  tx: Tx,
  skuId: string,
  qty = 1,
  now = new Date(),
): Promise<{ id: string; price: bigint; allowPromo: boolean } | null> {
  const schema = safeSchema();
  const table = Prisma.raw(`"${schema}"."FlashSale"`);

  // Cek apakah ada flash sale aktif untuk SKU ini; kunci + increment atomik dalam satu UPDATE.
  const active = await tx.flashSale.findFirst({
    where: {
      skuId,
      active: true,
      startsAt: { lte: now },
      endsAt: { gt: now },
    },
    orderBy: [{ price: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  if (!active) return null;

  const updated = await tx.$queryRaw<{ id: string; price: bigint; allowPromo: boolean }[]>(
    Prisma.sql`UPDATE ${table}
      SET "sold" = "sold" + ${qty}, "updatedAt" = NOW()
      WHERE "id" = ${active.id}
        AND "active" = true
        AND "startsAt" <= ${now}
        AND "endsAt" > ${now}
        AND ("sold" + ${qty}) <= "quota"
      RETURNING "id", "price", "allowPromo"`,
  );

  return updated[0] ?? null;
}
