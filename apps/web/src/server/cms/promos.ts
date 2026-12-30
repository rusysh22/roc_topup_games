import "server-only";

import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "../audit";
import {
  listResult,
  mutate,
  NotFoundError,
  paging,
  searchTerm,
  type ListQuery,
} from "../catalog/common";
import { TIERS } from "../catalog/pricing";
import { money } from "../catalog/schemas";
import { db } from "../db";
import { assertCan } from "../policy";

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
const optDate = z.preprocess(
  (v) => (v === "" || v == null ? null : v),
  z.coerce.date({ error: "date" }).nullable(),
);
const reqDate = z.coerce.date({ error: "date" });

export const promoCodeInput = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, "required")
      .max(40, "tooLong")
      .regex(/^[A-Za-z0-9_-]+$/, "slug")
      .transform((s) => s.toUpperCase()),
    descriptionId: text(160),
    descriptionEn: text(160),
    type: z.enum(["PERCENT", "FLAT"]),
    value: money,
    maxDiscount: money.default(0n),
    minSubtotal: money.default(0n),
    quotaTotal: int(0, 10_000_000).default(0),
    quotaPerUser: int(0, 100_000).default(0),
    startsAt: optDate,
    endsAt: optDate,
    isPublic: bool,
    newUserOnly: bool,
    allowWithFlashSale: bool,
    showStock: bool,
    showCountdown: bool,
    active: bool,
    scopeCategoryIds: z.array(z.string()).default([]),
    scopeGameIds: z.array(z.string()).default([]),
    scopeMethodCodes: z.array(z.string()).default([]),
    scopeTiers: z.array(z.enum(TIERS)).default([]),
  })
  .refine((p) => p.type !== "PERCENT" || (p.value >= 1n && p.value <= 10000n), {
    path: ["value"],
    message: "range",
  })
  .refine((p) => !p.startsAt || !p.endsAt || p.endsAt > p.startsAt, {
    path: ["endsAt"],
    message: "dateOrder",
  });

export const flashSaleInput = z
  .object({
    title: requiredText(80),
    skuId: requiredText(64),
    price: money,
    quota: int(1, 1_000_000),
    startsAt: reqDate,
    endsAt: reqDate,
    allowPromo: bool,
    active: bool,
  })
  .refine((f) => f.price > 0n, { path: ["price"], message: "money" })
  .refine((f) => f.endsAt > f.startsAt, { path: ["endsAt"], message: "dateOrder" });

export const announcementInput = z
  .object({
    textId: requiredText(200),
    textEn: text(200),
    href: z
      .preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string().max(200, "tooLong"))
      .refine((s) => !s || /^\/(?!\/)[a-z0-9\-/]*$/.test(s), "href"),
    tone: z.enum(["info", "success", "peach", "volt", "fog"]),
    sortOrder: int(0, 9999).default(0),
    startsAt: optDate,
    endsAt: optDate,
    active: bool,
  })
  .refine((a) => !a.startsAt || !a.endsAt || a.endsAt > a.startsAt, {
    path: ["endsAt"],
    message: "dateOrder",
  });

export async function listPromoCodes(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "promos.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const activeFilter = query.filters?.active;
  const where: Prisma.PromoCodeWhereInput = {
    ...(q && {
      OR: [
        { code: { contains: q, mode: "insensitive" } },
        { descriptionId: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(activeFilter === "yes" && { active: true }),
    ...(activeFilter === "no" && { active: false }),
  };
  const [rows, total] = await Promise.all([
    db.promoCode.findMany({ where, orderBy: [{ createdAt: "desc" }], skip, take }),
    db.promoCode.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getPromoCode(actor: Actor, id: string) {
  assertCan(actor.role, "promos.manage");
  return db.promoCode.findUnique({ where: { id } });
}

export async function getPromoScopeChoices(actor: Actor) {
  assertCan(actor.role, "promos.manage");
  const [categories, games, methods] = await Promise.all([
    db.category.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }],
      select: { id: true, nameId: true },
    }),
    db.game.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
      select: { id: true, nameId: true },
    }),
    db.paymentMethod.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }],
      select: { code: true, nameId: true },
    }),
  ]);
  return { categories, games, methods };
}

export function savePromoCode(
  actor: Actor,
  id: string | null,
  raw: unknown,
  /** `imageKey` null = hapus gambar, undefined = tidak berubah. */
  media: { imageKey?: string | null } = {},
) {
  return mutate(
    actor,
    "promos.manage",
    promoCodeInput,
    raw,
    async (input) =>
      db.$transaction(async (tx) => {
        const scope: Record<string, unknown> = {};
        if (input.scopeCategoryIds.length) scope.categoryIds = input.scopeCategoryIds;
        if (input.scopeGameIds.length) scope.gameIds = input.scopeGameIds;
        if (input.scopeMethodCodes.length) scope.methodCodes = input.scopeMethodCodes;
        if (input.scopeTiers.length) scope.tiers = input.scopeTiers;

        const data = {
          code: input.code,
          descriptionId: input.descriptionId,
          descriptionEn: input.descriptionEn,
          type: input.type,
          value: input.value,
          maxDiscount: input.maxDiscount,
          minSubtotal: input.minSubtotal,
          quotaTotal: input.quotaTotal,
          quotaPerUser: input.quotaPerUser,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          isPublic: input.isPublic,
          newUserOnly: input.newUserOnly,
          allowWithFlashSale: input.allowWithFlashSale,
          showStock: input.showStock,
          showCountdown: input.showCountdown,
          ...(media.imageKey !== undefined && { imageKey: media.imageKey }),
          active: input.active,
          scope: scope as Prisma.InputJsonValue,
        };

        if (!id) {
          const row = await tx.promoCode.create({ data });
          await writeAudit(tx, actor, {
            action: "create",
            entity: "PromoCode",
            entityId: row.id,
            after: row,
          });
          return row.id;
        }
        const before = await tx.promoCode.findUnique({ where: { id } });
        if (!before) throw new NotFoundError();
        const row = await tx.promoCode.update({ where: { id }, data });
        await writeAudit(tx, actor, {
          action: "update",
          entity: "PromoCode",
          entityId: id,
          before,
          after: row,
        });
        return id;
      }),
    "code",
  );
}

export async function listFlashSales(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "promos.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const activeFilter = query.filters?.active;
  const where: Prisma.FlashSaleWhereInput = {
    ...(q && {
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { sku: { nameId: { contains: q, mode: "insensitive" } } },
        { sku: { code: { contains: q, mode: "insensitive" } } },
      ],
    }),
    ...(activeFilter === "yes" && { active: true }),
    ...(activeFilter === "no" && { active: false }),
  };
  const [rows, total] = await Promise.all([
    db.flashSale.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip,
      take,
      include: {
        sku: {
          select: {
            code: true,
            nameId: true,
            game: { select: { slug: true, nameId: true } },
            prices: { where: { tier: "COMMON" }, take: 1, select: { price: true } },
          },
        },
      },
    }),
    db.flashSale.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function listSkusForFlashSaleWizard(actor: Actor) {
  assertCan(actor.role, "promos.manage");
  return db.sku.findMany({
    where: { active: true, game: { status: "ACTIVE" } },
    orderBy: [{ game: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    include: {
      game: { select: { nameId: true, slug: true } },
      prices: { where: { tier: "COMMON" }, take: 1, select: { price: true } },
    },
    take: 250,
  });
}

export function createFlashSale(actor: Actor, raw: unknown) {
  return mutate(actor, "promos.manage", flashSaleInput, raw, async (input) =>
    db.$transaction(async (tx) => {
      const sku = await tx.sku.findUnique({ where: { id: input.skuId }, select: { id: true } });
      if (!sku) throw new NotFoundError();
      const row = await tx.flashSale.create({ data: input });
      await writeAudit(tx, actor, {
        action: "create",
        entity: "FlashSale",
        entityId: row.id,
        after: row,
      });
      return row.id;
    }),
  );
}

export async function toggleFlashSaleActive(actor: Actor, id: string, active: boolean) {
  assertCan(actor.role, "promos.manage");
  return db.$transaction(async (tx) => {
    const before = await tx.flashSale.findUnique({ where: { id } });
    if (!before) throw new NotFoundError();
    const after = await tx.flashSale.update({ where: { id }, data: { active } });
    await writeAudit(tx, actor, {
      action: active ? "activate" : "deactivate",
      entity: "FlashSale",
      entityId: id,
      before,
      after,
    });
    return after;
  });
}

export async function listAnnouncements(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "promos.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const where: Prisma.AnnouncementWhereInput = {
    ...(q && {
      OR: [
        { textId: { contains: q, mode: "insensitive" } },
        { textEn: { contains: q, mode: "insensitive" } },
      ],
    }),
  };
  const [rows, total] = await Promise.all([
    db.announcement.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      skip,
      take,
    }),
    db.announcement.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getAnnouncement(actor: Actor, id: string) {
  assertCan(actor.role, "promos.manage");
  return db.announcement.findUnique({ where: { id } });
}

export function saveAnnouncement(actor: Actor, id: string | null, raw: unknown) {
  return mutate(actor, "promos.manage", announcementInput, raw, (input) =>
    db.$transaction(async (tx) => {
      if (!id) {
        const row = await tx.announcement.create({ data: input });
        await writeAudit(tx, actor, {
          action: "create",
          entity: "Announcement",
          entityId: row.id,
          after: row,
        });
        return row.id;
      }
      const before = await tx.announcement.findUnique({ where: { id } });
      if (!before) throw new NotFoundError();
      const row = await tx.announcement.update({ where: { id }, data: input });
      await writeAudit(tx, actor, {
        action: "update",
        entity: "Announcement",
        entityId: id,
        before,
        after: row,
      });
      return id;
    }),
  );
}
