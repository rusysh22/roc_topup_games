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
import { publishStatus, slug } from "../catalog/schemas";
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

export const cmsPageInput = z
  .object({
    slug,
    titleId: requiredText(120),
    titleEn: text(120),
    bodyId: requiredText(10_000),
    bodyEn: text(10_000),
    metaDescId: text(200),
    metaDescEn: text(200),
    status: publishStatus,
    startsAt: optDate,
    endsAt: optDate,
    sortOrder: int(0, 9999).default(0),
  })
  .refine((p) => !p.startsAt || !p.endsAt || p.endsAt > p.startsAt, {
    path: ["endsAt"],
    message: "dateOrder",
  });

export const faqInput = z.object({
  category: requiredText(40),
  questionId: requiredText(200),
  questionEn: text(200),
  answerId: requiredText(4000),
  answerEn: text(4000),
  sortOrder: int(0, 9999).default(0),
  active: bool,
});

export const searchAliasInput = z.object({
  gameId: requiredText(64),
  alias: requiredText(40).transform((s) => s.toLowerCase()),
});

export async function listCmsPages(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "content.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const status = query.filters?.status;
  const where: Prisma.CmsPageWhereInput = {
    ...(q && {
      OR: [
        { slug: { contains: q, mode: "insensitive" } },
        { titleId: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(status &&
      ["DRAFT", "ACTIVE", "ARCHIVED"].includes(status) && { status: status as "ACTIVE" }),
  };
  const [rows, total] = await Promise.all([
    db.cmsPage.findMany({ where, orderBy: [{ sortOrder: "asc" }, { slug: "asc" }], skip, take }),
    db.cmsPage.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getCmsPage(actor: Actor, id: string) {
  assertCan(actor.role, "content.manage");
  return db.cmsPage.findUnique({ where: { id } });
}

export function saveCmsPage(actor: Actor, id: string | null, raw: unknown) {
  return mutate(
    actor,
    "content.manage",
    cmsPageInput,
    raw,
    (input) =>
      db.$transaction(async (tx) => {
        if (!id) {
          const row = await tx.cmsPage.create({ data: input });
          await writeAudit(tx, actor, {
            action: "create",
            entity: "CmsPage",
            entityId: row.id,
            after: row,
          });
          return row.id;
        }
        const before = await tx.cmsPage.findUnique({ where: { id } });
        if (!before) throw new NotFoundError();
        const row = await tx.cmsPage.update({ where: { id }, data: input });
        await writeAudit(tx, actor, {
          action: "update",
          entity: "CmsPage",
          entityId: id,
          before,
          after: row,
        });
        return id;
      }),
    "slug",
  );
}

export async function listFaqs(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "content.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const where: Prisma.FaqWhereInput = {
    ...(q && {
      OR: [
        { category: { contains: q, mode: "insensitive" } },
        { questionId: { contains: q, mode: "insensitive" } },
      ],
    }),
  };
  const [rows, total] = await Promise.all([
    db.faq.findMany({ where, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], skip, take }),
    db.faq.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getFaq(actor: Actor, id: string) {
  assertCan(actor.role, "content.manage");
  return db.faq.findUnique({ where: { id } });
}

export function saveFaq(actor: Actor, id: string | null, raw: unknown) {
  return mutate(actor, "content.manage", faqInput, raw, (input) =>
    db.$transaction(async (tx) => {
      if (!id) {
        const row = await tx.faq.create({ data: input });
        await writeAudit(tx, actor, {
          action: "create",
          entity: "Faq",
          entityId: row.id,
          after: row,
        });
        return row.id;
      }
      const before = await tx.faq.findUnique({ where: { id } });
      if (!before) throw new NotFoundError();
      const row = await tx.faq.update({ where: { id }, data: input });
      await writeAudit(tx, actor, {
        action: "update",
        entity: "Faq",
        entityId: id,
        before,
        after: row,
      });
      return id;
    }),
  );
}

export async function listSearchAliases(actor: Actor) {
  assertCan(actor.role, "catalog.manage");
  const [aliases, games] = await Promise.all([
    db.searchAlias.findMany({
      orderBy: [{ game: { nameId: "asc" } }, { alias: "asc" }],
      include: { game: { select: { id: true, slug: true, nameId: true } } },
    }),
    db.game.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
      select: { id: true, nameId: true },
    }),
  ]);
  return { aliases, games };
}

export function addSearchAlias(actor: Actor, raw: unknown) {
  return mutate(
    actor,
    "catalog.manage",
    searchAliasInput,
    raw,
    (input) =>
      db.$transaction(async (tx) => {
        const row = await tx.searchAlias.create({ data: input });
        await writeAudit(tx, actor, {
          action: "create",
          entity: "SearchAlias",
          entityId: row.id,
          after: row,
        });
        return row.id;
      }),
    "alias",
  );
}

export async function deleteSearchAlias(actor: Actor, id: string) {
  assertCan(actor.role, "catalog.manage");
  await db.$transaction(async (tx) => {
    const before = await tx.searchAlias.findUnique({ where: { id } });
    if (!before) throw new NotFoundError();
    await tx.searchAlias.delete({ where: { id } });
    await writeAudit(tx, actor, {
      action: "deactivate",
      entity: "SearchAlias",
      entityId: id,
      before,
    });
  });
}
