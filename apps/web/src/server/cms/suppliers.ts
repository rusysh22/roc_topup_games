import "server-only";

import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "../audit";
import {
  FieldError,
  listResult,
  mutate,
  NotFoundError,
  paging,
  searchTerm,
  type ListQuery,
} from "../catalog/common";
import { money } from "../catalog/schemas";
import { applyCostChange } from "../catalog/skus";
import { db } from "../db";
import { syncAllSupplierPrices } from "../fulfillment/sync";
import { assertCan, can } from "../policy";

const str = (max: number) => z.string().trim().max(max, "tooLong");
const text = (max: number) => z.preprocess((v) => v ?? "", str(max));
const requiredText = (max: number) => z.preprocess((v) => v ?? "", str(max).min(1, "required"));
const int = (min: number, max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.replace(/[.,\s]/g, "") : v),
    z.coerce.number({ error: "number" }).int("number").min(min, "range").max(max, "range"),
  );
const bool = z.preprocess(
  (v) => v === true || v === "on" || v === "true" || v === "1",
  z.boolean(),
);

export const supplierInput = z.object({
  code: z
    .string()
    .trim()
    .min(1, "required")
    .max(32, "tooLong")
    .regex(/^[A-Z0-9_-]+$/, "skuCode"),
  name: requiredText(80),
  adapter: requiredText(32),
  secretRef: text(80),
  balance: money,
  lowBalanceThreshold: money,
  active: bool,
});

export const skuSupplierInput = z.object({
  skuId: requiredText(48),
  supplierId: requiredText(48),
  supplierCode: requiredText(64),
  costPrice: money,
  priority: int(1, 20),
  active: bool,
});

export async function listCmsSuppliers(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "suppliers.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const where: Prisma.SupplierWhereInput = {
    ...(q && {
      OR: [
        { code: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { adapter: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(f.active === "yes" && { active: true }),
    ...(f.active === "no" && { active: false }),
  };

  const [rows, total] = await Promise.all([
    db.supplier.findMany({
      where,
      orderBy: [{ active: "desc" }, { code: "asc" }],
      skip,
      take,
      include: { _count: { select: { skus: true, fulfillments: true } } },
    }),
    db.supplier.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getCmsSupplier(actor: Actor, id: string) {
  assertCan(actor.role, "suppliers.manage");
  return db.supplier.findUnique({
    where: { id },
    include: {
      _count: { select: { skus: true, fulfillments: true } },
    },
  });
}

export function saveCmsSupplier(actor: Actor, id: string | null, raw: unknown) {
  return mutate(
    actor,
    "suppliers.manage",
    supplierInput,
    raw,
    (input) =>
      db.$transaction(async (tx) => {
        if (!id) {
          const row = await tx.supplier.create({ data: input });
          await writeAudit(tx, actor, {
            action: "create",
            entity: "Supplier",
            entityId: row.id,
            after: row,
          });
          return row.id;
        }
        const before = await tx.supplier.findUnique({ where: { id } });
        if (!before) throw new NotFoundError();
        const row = await tx.supplier.update({ where: { id }, data: input });
        await writeAudit(tx, actor, {
          action: "update",
          entity: "Supplier",
          entityId: id,
          before,
          after: row,
        });
        return id;
      }),
    "code",
  );
}

export async function toggleCmsSuppliers(
  actor: Actor,
  ids: readonly string[],
  active: boolean,
): Promise<number> {
  assertCan(actor.role, "suppliers.manage");
  if (ids.length === 0) return 0;
  return db.$transaction(async (tx) => {
    const rows = await tx.supplier.findMany({ where: { id: { in: [...ids] } } });
    let count = 0;
    for (const r of rows) {
      if (r.active === active) continue;
      const updated = await tx.supplier.update({
        where: { id: r.id },
        data: { active },
      });
      await writeAudit(tx, actor, {
        action: active ? "activate" : "deactivate",
        entity: "Supplier",
        entityId: r.id,
        before: r,
        after: updated,
      });
      count += 1;
    }
    return count;
  });
}

export async function runCmsSupplierSync(actor: Actor, supplierId?: string) {
  assertCan(actor.role, "suppliers.manage");
  return syncAllSupplierPrices({ supplierId, actor });
}

/** Dana masuk yang tidak cocok: urusan Finance & Owner (D-075). */
const MONEY_ALERTS = ["Payment", "WalletTopup", "ResellerApplication"];

export async function listActiveAdminAlerts(actor: Actor, take = 20) {
  if (!can(actor.role, "suppliers.manage") && !can(actor.role, "orders.view")) {
    return [];
  }
  const canSupplier = can(actor.role, "suppliers.manage");
  const canOrder = can(actor.role, "orders.view");
  return db.adminAlert.findMany({
    where: {
      resolvedAt: null,
      ...(canSupplier && !canOrder
        ? { entity: { in: ["Supplier", "Sku"] } }
        : !canSupplier && canOrder
          ? {
              entity: {
                in: ["Order", ...(can(actor.role, "orders.refundManual") ? MONEY_ALERTS : [])],
              },
            }
          : {}),
    },
    orderBy: [{ severity: "desc" }, { createdAt: "desc" }],
    take,
  });
}

export async function resolveAdminAlertById(actor: Actor, alertId: string): Promise<void> {
  const alert = await db.adminAlert.findUnique({ where: { id: alertId } });
  if (!alert) throw new NotFoundError();
  if (alert.entity === "Order") {
    assertCan(actor.role, "orders.retry");
  } else if (MONEY_ALERTS.includes(alert.entity)) {
    assertCan(actor.role, "orders.refundManual");
  } else {
    assertCan(actor.role, "suppliers.manage");
  }
  await db.$transaction(async (tx) => {
    if (alert.resolvedAt) return;
    const updated = await tx.adminAlert.update({
      where: { id: alertId },
      data: { resolvedAt: new Date() },
    });
    await writeAudit(tx, actor, {
      action: "resolve_alert",
      entity: alert.entity,
      entityId: alert.entityId,
      before: alert,
      after: updated,
    });
  });
}

export async function listCmsSkuSuppliers(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "suppliers.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const where: Prisma.SkuSupplierWhereInput = {
    ...(f.supplierId && { supplierId: f.supplierId }),
    ...(f.active === "yes" && { active: true }),
    ...(f.active === "no" && { active: false }),
    ...(q && {
      OR: [
        { supplierCode: { contains: q, mode: "insensitive" } },
        { sku: { code: { contains: q, mode: "insensitive" } } },
        { sku: { nameId: { contains: q, mode: "insensitive" } } },
        { supplier: { code: { contains: q, mode: "insensitive" } } },
      ],
    }),
  };

  const [rows, total] = await Promise.all([
    db.skuSupplier.findMany({
      where,
      orderBy: [{ sku: { code: "asc" } }, { priority: "asc" }],
      skip,
      take,
      include: {
        sku: {
          select: {
            id: true,
            code: true,
            nameId: true,
            pricingMode: true,
            active: true,
            game: { select: { nameId: true } },
          },
        },
        supplier: { select: { id: true, code: true, name: true, active: true } },
      },
    }),
    db.skuSupplier.count({ where }),
  ]);

  return listResult(rows, total, page);
}

export async function saveCmsSkuSupplier(actor: Actor, raw: unknown) {
  return mutate(actor, "suppliers.manage", skuSupplierInput, raw, async (input) => {
    const now = new Date();
    const res = await db.$transaction(async (tx) => {
      const [sku, supplier] = await Promise.all([
        tx.sku.findUnique({ where: { id: input.skuId }, select: { id: true } }),
        tx.supplier.findUnique({ where: { id: input.supplierId }, select: { id: true } }),
      ]);
      if (!sku) throw new FieldError({ skuId: "notFound" });
      if (!supplier) throw new FieldError({ supplierId: "notFound" });

      const before = await tx.skuSupplier.findUnique({
        where: { skuId_supplierId: { skuId: input.skuId, supplierId: input.supplierId } },
      });

      const saved = await tx.skuSupplier.upsert({
        where: { skuId_supplierId: { skuId: input.skuId, supplierId: input.supplierId } },
        create: {
          skuId: input.skuId,
          supplierId: input.supplierId,
          supplierCode: input.supplierCode,
          costPrice: input.costPrice,
          priority: input.priority,
          active: input.active,
          syncedAt: now,
        },
        update: {
          supplierCode: input.supplierCode,
          costPrice: input.costPrice,
          priority: input.priority,
          active: input.active,
          syncedAt: now,
        },
      });

      if (before && before.costPrice !== input.costPrice && input.priority === 1) {
        const deactivated = await applyCostChange(
          tx,
          actor,
          input.skuId,
          input.supplierId,
          input.costPrice,
        );
        await tx.costChangeLog.create({
          data: {
            skuId: input.skuId,
            supplierId: input.supplierId,
            oldCost: before.costPrice,
            newCost: input.costPrice,
            deactivatedByLossGuard: deactivated,
          },
        });
      } else if (before && before.costPrice !== input.costPrice) {
        await tx.costChangeLog.create({
          data: {
            skuId: input.skuId,
            supplierId: input.supplierId,
            oldCost: before.costPrice,
            newCost: input.costPrice,
            deactivatedByLossGuard: false,
          },
        });
      }

      await writeAudit(tx, actor, {
        action: before ? "update" : "create",
        entity: "SkuSupplier",
        entityId: `${input.skuId}:${input.supplierId}`,
        before: before ?? undefined,
        after: saved,
      });
      return `${input.skuId}:${input.supplierId}`;
    });

    return res;
  });
}

export async function listCostChangeLogs(actor: Actor, limit = 50) {
  assertCan(actor.role, "suppliers.manage");
  return db.costChangeLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      sku: { select: { code: true, nameId: true, game: { select: { nameId: true } } } },
      supplier: { select: { code: true, name: true } },
    },
  });
}

export async function listSupplierOptions(actor: Actor) {
  assertCan(actor.role, "suppliers.manage");
  return db.supplier.findMany({
    orderBy: [{ active: "desc" }, { code: "asc" }],
    select: { id: true, code: true, name: true, active: true },
  });
}

export async function listSkuOptionsForMapping(actor: Actor) {
  assertCan(actor.role, "suppliers.manage");
  return db.sku.findMany({
    orderBy: [{ game: { nameId: "asc" } }, { code: "asc" }],
    take: 250,
    select: { id: true, code: true, nameId: true, game: { select: { nameId: true } } },
  });
}
