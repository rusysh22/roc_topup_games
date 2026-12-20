import "server-only";

import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type { BlacklistKind } from "@/generated/prisma/enums";

import { writeAudit, type Actor } from "../audit";
import {
  listResult,
  mutate,
  NotFoundError,
  paging,
  searchTerm,
  type ListQuery,
} from "../catalog/common";
import { db } from "../db";
import { normalizeBlacklistValue } from "../fraud/check";
import { assertCan } from "../policy";

const VALID_KINDS: readonly BlacklistKind[] = ["PHONE", "EMAIL", "GAME_ID", "IP"];

const str = (max: number) => z.string().trim().max(max, "tooLong");
const text = (max: number) => z.preprocess((v) => v ?? "", str(max));
const bool = z.preprocess(
  (v) => v === true || v === "on" || v === "true" || v === "1",
  z.boolean(),
);

export const blacklistInput = z
  .object({
    kind: z.enum(["PHONE", "EMAIL", "GAME_ID", "IP"]),
    value: z.preprocess((v) => v ?? "", str(120).min(1, "required")),
    reason: text(300),
    active: bool,
  })
  .superRefine((v, ctx) => {
    const norm = normalizeBlacklistValue(v.kind, v.value);
    if (!norm) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "required" });
      return;
    }
    if (v.kind === "PHONE" && !/^628\d{6,13}$/.test(norm)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "format" });
    }
    if (v.kind === "EMAIL" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(norm)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "format" });
    }
  });

export async function listBlacklistEntries(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "fraud.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const kind =
    query.filters?.kind && VALID_KINDS.includes(query.filters.kind as BlacklistKind)
      ? (query.filters.kind as BlacklistKind)
      : undefined;
  const activeFilter = query.filters?.active;

  const where: Prisma.BlacklistEntryWhereInput = {
    ...(kind && { kind }),
    ...(activeFilter === "yes" && { active: true }),
    ...(activeFilter === "no" && { active: false }),
    ...(q && {
      OR: [
        { value: { contains: q, mode: "insensitive" } },
        { reason: { contains: q, mode: "insensitive" } },
      ],
    }),
  };

  const [rows, total] = await Promise.all([
    db.blacklistEntry.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip,
      take,
      include: { createdBy: { select: { name: true } } },
    }),
    db.blacklistEntry.count({ where }),
  ]);

  return listResult(rows, total, page);
}

export async function getBlacklistEntry(actor: Actor, id: string) {
  assertCan(actor.role, "fraud.manage");
  return db.blacklistEntry.findUnique({ where: { id } });
}

export function saveBlacklistEntry(actor: Actor, id: string | null, raw: unknown) {
  return mutate(actor, "fraud.manage", blacklistInput, raw, (input) =>
    db.$transaction(async (tx) => {
      const normalized = normalizeBlacklistValue(input.kind, input.value);
      const data = {
        kind: input.kind,
        value: normalized,
        reason: input.reason,
        active: input.active,
      };
      if (id === null) {
        const created = await tx.blacklistEntry.create({
          data: { ...data, createdById: actor.id },
        });
        await writeAudit(tx, actor, {
          action: "create",
          entity: "BlacklistEntry",
          entityId: created.id,
          after: created,
        });
        return created.id;
      }
      const before = await tx.blacklistEntry.findUnique({ where: { id } });
      if (!before) throw new NotFoundError();
      const updated = await tx.blacklistEntry.update({ where: { id }, data });
      await writeAudit(tx, actor, {
        action: "update",
        entity: "BlacklistEntry",
        entityId: id,
        before,
        after: updated,
      });
      return id;
    }),
  );
}
