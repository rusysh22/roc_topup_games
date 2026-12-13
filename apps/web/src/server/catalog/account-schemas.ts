import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "../audit";
import { db } from "../db";
import { assertCan } from "../policy";

import { listResult, mutate, NotFoundError, paging, searchTerm, type ListQuery } from "./common";
import { accountSchemaInput, type AccountField } from "./schemas";

/** Baca `fields` JSON dengan aman (data lama/rusak → array kosong, tidak crash). */
export function readFields(value: Prisma.JsonValue): AccountField[] {
  const parsed = accountSchemaInput.shape.fields.safeParse(value);
  return parsed.success ? parsed.data : [];
}

export async function listAccountSchemas(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "catalog.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const where: Prisma.AccountSchemaWhereInput = q
    ? { name: { contains: q, mode: "insensitive" } }
    : {};
  const [rows, total] = await Promise.all([
    db.accountSchema.findMany({
      where,
      orderBy: { name: "asc" },
      skip,
      take,
      include: { _count: { select: { games: true } } },
    }),
    db.accountSchema.count({ where }),
  ]);
  return listResult(
    rows.map((r) => ({ ...r, fieldCount: readFields(r.fields).length })),
    total,
    page,
  );
}

export async function getAccountSchema(actor: Actor, id: string) {
  assertCan(actor.role, "catalog.manage");
  const row = await db.accountSchema.findUnique({ where: { id } });
  return row ? { ...row, fields: readFields(row.fields) } : null;
}

export function saveAccountSchema(actor: Actor, id: string | null, raw: unknown) {
  return mutate(
    actor,
    "catalog.manage",
    accountSchemaInput,
    raw,
    (input) =>
      db.$transaction(async (tx) => {
        const data = { name: input.name, fields: input.fields as unknown as Prisma.InputJsonValue };
        if (!id) {
          const row = await tx.accountSchema.create({ data });
          await writeAudit(tx, actor, {
            action: "create",
            entity: "AccountSchema",
            entityId: row.id,
            after: row,
          });
          return row.id;
        }
        const before = await tx.accountSchema.findUnique({ where: { id } });
        if (!before) throw new NotFoundError();
        const row = await tx.accountSchema.update({ where: { id }, data });
        await writeAudit(tx, actor, {
          action: "update",
          entity: "AccountSchema",
          entityId: id,
          before,
          after: row,
        });
        return id;
      }),
    "name",
  );
}
