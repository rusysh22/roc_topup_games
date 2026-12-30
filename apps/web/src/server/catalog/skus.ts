import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "../audit";
import { db, type Tx } from "../db";
import { assertCan } from "../policy";

import {
  FieldError,
  listResult,
  mutate,
  NotFoundError,
  paging,
  searchTerm,
  type ListQuery,
} from "./common";
import {
  lossTiers,
  PricingError,
  resolveTierPrices,
  TIERS,
  validatePrices,
  type Tier,
} from "./pricing";
import { skuInput } from "./schemas";

/** Alasan nonaktif otomatis — kode, ditampilkan lewat `codes.ts` (inactiveReason). */
export const LOSS_GUARD = "LOSS_GUARD";

const skuInclude = {
  game: { select: { id: true, nameId: true, slug: true } },
  group: { select: { id: true, nameId: true } },
  prices: true,
  suppliers: {
    orderBy: { priority: "asc" },
    include: { supplier: { select: { id: true, name: true } } },
  },
} satisfies Prisma.SkuInclude;

export type SkuRow = Prisma.SkuGetPayload<{ include: typeof skuInclude }>;

/** Modal = supplier aktif dengan prioritas terkecil (utama). */
export function primaryCost(sku: Pick<SkuRow, "suppliers">): bigint | null {
  return sku.suppliers.find((s) => s.active)?.costPrice ?? null;
}

export function priceOf(sku: Pick<SkuRow, "prices">, tier: Tier): bigint | null {
  return sku.prices.find((p) => p.tier === tier)?.price ?? null;
}

export async function listSkus(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "catalog.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const where: Prisma.SkuWhereInput = {
    ...(q && {
      OR: [
        { code: { contains: q, mode: "insensitive" } },
        { nameId: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
        { game: { nameId: { contains: q, mode: "insensitive" } } },
      ],
    }),
    ...(f.game && { gameId: f.game }),
    ...(f.active === "yes" ? { active: true } : f.active === "no" ? { active: false } : {}),
    ...(f.mode && ["MANUAL", "MARKUP"].includes(f.mode) && { pricingMode: f.mode as "MANUAL" }),
    ...(f.lossGuard === "yes" && { inactiveReason: LOSS_GUARD }),
  };
  const [rows, total] = await Promise.all([
    db.sku.findMany({
      where,
      orderBy: [{ game: { nameId: "asc" } }, { sortOrder: "asc" }, { baseQty: "asc" }],
      skip,
      take,
      include: skuInclude,
    }),
    db.sku.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getSku(actor: Actor, id: string) {
  assertCan(actor.role, "catalog.manage");
  return db.sku.findUnique({ where: { id }, include: skuInclude });
}

export async function supplierOptions(actor: Actor) {
  assertCan(actor.role, "catalog.manage");
  return db.supplier.findMany({
    where: { active: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

function pricingErrors(issues: PricingError[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.tier ? `tiers.${TIERS.indexOf(issue.tier)}.price` : "_form";
    out[key] ??=
      issue.code === "BELOW_COST"
        ? "belowCost"
        : issue.code === "TIER_ORDER"
          ? "tierOrder"
          : issue.code === "NO_COST"
            ? "noCost"
            : "money";
  }
  return out;
}

/**
 * Simpan SKU + harga semua tier + supplier utama dalam SATU transaksi.
 * Harga dihitung ulang di server (mode MARKUP) — nilai harga dari klien tidak dipercaya.
 * Guard rugi: harga < modal ditolak (D-015, 02_PRD §7).
 * `media.iconKey`: gambar khusus nominal ini; `null` = kembali ke gambar grup.
 */
export function saveSku(
  actor: Actor,
  id: string | null,
  raw: unknown,
  media: { iconKey?: string | null } = {},
) {
  return mutate(
    actor,
    "catalog.manage",
    skuInput,
    raw,
    (input) =>
      db.$transaction(async (tx) => {
        if (input.groupId) {
          const group = await tx.skuGroup.findUnique({ where: { id: input.groupId } });
          if (!group || group.gameId !== input.gameId)
            throw new FieldError({ groupId: "groupGame" });
        }
        if (input.supplierId && input.costPrice === null)
          throw new FieldError({ costPrice: "required" });
        if (input.costPrice !== null && !input.supplierId)
          throw new FieldError({ supplierId: "required" });

        let prices: Record<Tier, bigint>;
        try {
          prices = resolveTierPrices({
            mode: input.pricingMode,
            cost: input.costPrice,
            roundTo: input.roundTo,
            tiers: input.tiers,
          });
        } catch (error) {
          if (error instanceof PricingError) throw new FieldError({ costPrice: "noCost" });
          throw error;
        }
        const issues = validatePrices(prices, input.allowBelowCost ? null : input.costPrice);
        if (issues.length > 0) throw new FieldError(pricingErrors(issues));

        const { tiers, supplierId, supplierCode, costPrice, ...skuData } = input;
        // Aktif manual menghapus alasan nonaktif otomatis.
        const data = { ...skuData, ...media, inactiveReason: skuData.active ? "" : undefined };

        const before = id ? await tx.sku.findUnique({ where: { id }, include: skuInclude }) : null;
        if (id && !before) throw new NotFoundError();
        const sku = id
          ? await tx.sku.update({ where: { id }, data })
          : await tx.sku.create({ data: { ...data, inactiveReason: "" } });

        for (const row of tiers) {
          const values = {
            price: prices[row.tier],
            markupBp: row.markupBp,
            markupFlat: row.markupFlat,
          };
          await tx.skuPrice.upsert({
            where: { skuId_tier: { skuId: sku.id, tier: row.tier } },
            create: { skuId: sku.id, tier: row.tier, ...values },
            update: values,
          });
        }

        if (supplierId && costPrice !== null) {
          // Satu supplier utama di Batch 02; cadangan & sinkron harga menyusul Batch 06.
          await tx.skuSupplier.updateMany({
            where: { skuId: sku.id, supplierId: { not: supplierId }, priority: 1 },
            data: { priority: 2 },
          });
          await tx.skuSupplier.upsert({
            where: { skuId_supplierId: { skuId: sku.id, supplierId } },
            create: { skuId: sku.id, supplierId, supplierCode, costPrice, priority: 1 },
            update: { supplierCode, costPrice, priority: 1, active: true },
          });
        }

        const after = await tx.sku.findUnique({ where: { id: sku.id }, include: skuInclude });
        await writeAudit(tx, actor, {
          action: id ? "update" : "create",
          entity: "Sku",
          entityId: sku.id,
          before: before ?? undefined,
          after,
        });
        return sku.id;
      }),
    "code",
  );
}

/** Aktif/nonaktif massal (aksi massal ListPage). */
export async function setSkusActive(actor: Actor, ids: string[], active: boolean): Promise<number> {
  assertCan(actor.role, "catalog.manage");
  if (ids.length === 0) return 0;
  return db.$transaction(async (tx) => {
    let changed = 0;
    for (const id of ids.slice(0, 200)) {
      const before = await tx.sku.findUnique({
        where: { id },
        include: { prices: true, suppliers: true },
      });
      if (!before || before.active === active) continue;
      if (active) {
        // Jangan aktifkan SKU yang akan rugi.
        const cost = before.suppliers
          .filter((s) => s.active)
          .sort((a, b) => a.priority - b.priority)[0]?.costPrice;
        const prices = Object.fromEntries(before.prices.map((p) => [p.tier, p.price])) as Record<
          Tier,
          bigint
        >;
        if (
          !before.allowBelowCost &&
          cost !== undefined &&
          before.prices.length === TIERS.length &&
          lossTiers(prices, cost).length > 0
        )
          continue;
      }
      const row = await tx.sku.update({
        where: { id },
        data: { active, inactiveReason: "" },
      });
      await writeAudit(tx, actor, {
        action: active ? "activate" : "deactivate",
        entity: "Sku",
        entityId: id,
        before: { active: before.active },
        after: { active: row.active },
      });
      changed++;
    }
    return changed;
  });
}

/**
 * Perubahan modal dari supplier (dipanggil sinkron harga Batch 06, atau impor).
 * Bila modal baru > harga tier mana pun → SKU dinonaktifkan dengan alasan LOSS_GUARD.
 * Mengembalikan `true` bila SKU dinonaktifkan.
 */
export async function applyCostChange(
  tx: Tx,
  actor: Actor,
  skuId: string,
  supplierId: string,
  newCost: bigint,
): Promise<boolean> {
  const sku = await tx.sku.findUnique({
    where: { id: skuId },
    include: { prices: true, suppliers: true },
  });
  if (!sku) throw new NotFoundError();
  const link = sku.suppliers.find((s) => s.supplierId === supplierId);
  if (!link) throw new NotFoundError();
  await tx.skuSupplier.update({
    where: { skuId_supplierId: { skuId, supplierId } },
    data: { costPrice: newCost, syncedAt: new Date() },
  });
  const primary = sku.suppliers.filter((s) => s.active).sort((a, b) => a.priority - b.priority)[0];
  const isPrimary = primary?.supplierId === supplierId;
  const prices = Object.fromEntries(sku.prices.map((p) => [p.tier, p.price])) as Record<
    Tier,
    bigint
  >;
  const loss =
    isPrimary && !sku.allowBelowCost && sku.prices.length === TIERS.length
      ? lossTiers(prices, newCost)
      : [];
  await writeAudit(tx, actor, {
    action: "costChange",
    entity: "Sku",
    entityId: skuId,
    before: { supplierId, costPrice: link.costPrice },
    after: { supplierId, costPrice: newCost, lossTiers: loss },
  });
  if (loss.length > 0 && sku.active) {
    await tx.sku.update({
      where: { id: skuId },
      data: { active: false, inactiveReason: LOSS_GUARD },
    });
    await writeAudit(tx, actor, {
      action: "deactivate",
      entity: "Sku",
      entityId: skuId,
      before: { active: true },
      after: { active: false, inactiveReason: LOSS_GUARD },
      reason: LOSS_GUARD,
    });
    return true;
  }
  return false;
}
