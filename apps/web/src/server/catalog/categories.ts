import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "../audit";
import { db } from "../db";
import { assertCan } from "../policy";

import { listResult, mutate, NotFoundError, paging, searchTerm, type ListQuery } from "./common";
import { categoryInput } from "./schemas";

export async function listCategories(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "catalog.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const active = query.filters?.active;
  const where: Prisma.CategoryWhereInput = {
    ...(q && {
      OR: [
        { nameId: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(active === "yes" ? { active: true } : active === "no" ? { active: false } : {}),
  };
  const [rows, total] = await Promise.all([
    db.category.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
      skip,
      take,
      include: { _count: { select: { games: true } } },
    }),
    db.category.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getCategory(actor: Actor, id: string) {
  assertCan(actor.role, "catalog.manage");
  return db.category.findUnique({ where: { id } });
}

export function saveCategory(
  actor: Actor,
  id: string | null,
  raw: unknown,
  media: { noticeImageKey?: string | null } = {},
) {
  return mutate(
    actor,
    "catalog.manage",
    categoryInput,
    raw,
    (input) =>
      db.$transaction(async (tx) => {
        if (!id) {
          const row = await tx.category.create({ data: { ...input, ...media } });
          await writeAudit(tx, actor, {
            action: "create",
            entity: "Category",
            entityId: row.id,
            after: row,
          });
          return row.id;
        }
        const before = await tx.category.findUnique({ where: { id } });
        if (!before) throw new NotFoundError();
        const row = await tx.category.update({ where: { id }, data: { ...input, ...media } });
        await writeAudit(tx, actor, {
          action: "update",
          entity: "Category",
          entityId: id,
          before,
          after: row,
        });
        return id;
      }),
    "slug",
  );
}
