import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "../audit";
import { db } from "../db";
import { assertCan } from "../policy";

import { listResult, mutate, NotFoundError, paging, searchTerm, type ListQuery } from "./common";
import { bannerInput } from "./schemas";

export async function listBanners(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "promos.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const status = query.filters?.status;
  const where: Prisma.BannerWhereInput = {
    ...(q && {
      OR: [
        { titleId: { contains: q, mode: "insensitive" } },
        { accentId: { contains: q, mode: "insensitive" } },
        { titleEn: { contains: q, mode: "insensitive" } },
        { tagId: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(status &&
      ["DRAFT", "ACTIVE", "ARCHIVED"].includes(status) && { status: status as "ACTIVE" }),
  };
  const [rows, total] = await Promise.all([
    db.banner.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      skip,
      take,
    }),
    db.banner.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getBanner(actor: Actor, id: string) {
  assertCan(actor.role, "promos.manage");
  return db.banner.findUnique({ where: { id } });
}

export function saveBanner(
  actor: Actor,
  id: string | null,
  raw: unknown,
  media: { imageKey?: string } = {},
) {
  return mutate(actor, "promos.manage", bannerInput, raw, (input) =>
    db.$transaction(async (tx) => {
      const data = { ...input, ...(media.imageKey && { imageKey: media.imageKey }) };
      if (!id) {
        const row = await tx.banner.create({ data });
        await writeAudit(tx, actor, {
          action: "create",
          entity: "Banner",
          entityId: row.id,
          after: row,
        });
        return row.id;
      }
      const before = await tx.banner.findUnique({ where: { id } });
      if (!before) throw new NotFoundError();
      const row = await tx.banner.update({ where: { id }, data });
      await writeAudit(tx, actor, {
        action: "update",
        entity: "Banner",
        entityId: id,
        before,
        after: row,
      });
      return id;
    }),
  );
}
