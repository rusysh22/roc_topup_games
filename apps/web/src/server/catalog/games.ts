import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "../audit";
import { db } from "../db";
import { assertCan } from "../policy";

import { listResult, mutate, NotFoundError, paging, searchTerm, type ListQuery } from "./common";
import { gameInput } from "./schemas";

export async function listGames(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "catalog.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const where: Prisma.GameWhereInput = {
    ...(q && {
      OR: [
        { nameId: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { publisher: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(f.status &&
      ["DRAFT", "ACTIVE", "ARCHIVED"].includes(f.status) && { status: f.status as "ACTIVE" }),
    ...(f.category && { categoryId: f.category }),
    ...(f.delivery &&
      ["AUTO", "MANUAL"].includes(f.delivery) && { deliveryType: f.delivery as "AUTO" }),
  };
  const [rows, total] = await Promise.all([
    db.game.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
      skip,
      take,
      include: { category: true, _count: { select: { skus: true } } },
    }),
    db.game.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getGame(actor: Actor, id: string) {
  assertCan(actor.role, "catalog.manage");
  return db.game.findUnique({ where: { id }, include: { category: true } });
}

/** Opsi Combobox (ringan). */
export async function gameOptions(actor: Actor) {
  assertCan(actor.role, "catalog.manage");
  return db.game.findMany({
    select: { id: true, nameId: true, slug: true },
    orderBy: { nameId: "asc" },
  });
}

export function saveGame(
  actor: Actor,
  id: string | null,
  raw: unknown,
  media: { coverKey?: string; iconKey?: string } = {},
) {
  return mutate(
    actor,
    "catalog.manage",
    gameInput,
    raw,
    (input) =>
      db.$transaction(async (tx) => {
        const data = {
          ...input,
          initials: input.initials || initialsOf(input.nameId),
          ...(media.coverKey && { coverKey: media.coverKey }),
          ...(media.iconKey && { iconKey: media.iconKey }),
        };
        if (!id) {
          const row = await tx.game.create({ data });
          await writeAudit(tx, actor, {
            action: "create",
            entity: "Game",
            entityId: row.id,
            after: row,
          });
          return row.id;
        }
        const before = await tx.game.findUnique({ where: { id } });
        if (!before) throw new NotFoundError();
        const row = await tx.game.update({ where: { id }, data });
        await writeAudit(tx, actor, {
          action: "update",
          entity: "Game",
          entityId: id,
          before,
          after: row,
        });
        return id;
      }),
    "slug",
  );
}

/** "Arena Legends" → "AL"; satu kata → dua huruf pertama. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return words
    .slice(0, 2)
    .map((w) => w[0]!)
    .join("")
    .toUpperCase();
}
