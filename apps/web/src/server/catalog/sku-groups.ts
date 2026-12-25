import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "../audit";
import { db } from "../db";
import { assertCan } from "../policy";

import { listResult, mutate, NotFoundError, paging, searchTerm, type ListQuery } from "./common";
import { skuGroupInput } from "./schemas";

export async function listSkuGroups(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "catalog.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const game = query.filters?.game;
  const where: Prisma.SkuGroupWhereInput = {
    ...(q && {
      OR: [
        { nameId: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
        { game: { nameId: { contains: q, mode: "insensitive" } } },
      ],
    }),
    ...(game && { gameId: game }),
  };
  const [rows, total] = await Promise.all([
    db.skuGroup.findMany({
      where,
      orderBy: [{ game: { nameId: "asc" } }, { sortOrder: "asc" }],
      skip,
      take,
      include: { game: { select: { id: true, nameId: true } }, _count: { select: { skus: true } } },
    }),
    db.skuGroup.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getSkuGroup(actor: Actor, id: string) {
  assertCan(actor.role, "catalog.manage");
  return db.skuGroup.findUnique({ where: { id }, include: { game: true } });
}

export async function skuGroupOptions(actor: Actor) {
  assertCan(actor.role, "catalog.manage");
  return db.skuGroup.findMany({
    select: { id: true, nameId: true, gameId: true },
    orderBy: [{ gameId: "asc" }, { sortOrder: "asc" }],
  });
}

export function saveSkuGroup(
  actor: Actor,
  id: string | null,
  raw: unknown,
  media: { noticeImageKey?: string | null; iconKey?: string | null } = {},
) {
  return mutate(actor, "catalog.manage", skuGroupInput, raw, (input) =>
    db.$transaction(async (tx) => {
      if (!id) {
        const row = await tx.skuGroup.create({ data: { ...input, ...media } });
        await writeAudit(tx, actor, {
          action: "create",
          entity: "SkuGroup",
          entityId: row.id,
          after: row,
        });
        return row.id;
      }
      const before = await tx.skuGroup.findUnique({ where: { id } });
      if (!before) throw new NotFoundError();
      const row = await tx.skuGroup.update({ where: { id }, data: { ...input, ...media } });
      await writeAudit(tx, actor, {
        action: "update",
        entity: "SkuGroup",
        entityId: id,
        before,
        after: row,
      });
      return id;
    }),
  );
}
