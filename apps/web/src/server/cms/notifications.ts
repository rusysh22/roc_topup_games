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
import { db } from "../db";
import { assertCan } from "../policy";

const str = (max: number) => z.string().trim().max(max, "tooLong");
const text = (max: number) => z.preprocess((v) => v ?? "", str(max));
const requiredText = (max: number) => z.preprocess((v) => v ?? "", str(max).min(1, "required"));
const bool = z.preprocess(
  (v) => v === true || v === "on" || v === "true" || v === "1",
  z.boolean(),
);

export const notificationTemplateInput = z.object({
  nameId: requiredText(120),
  nameEn: text(120),
  subjectId: text(160),
  subjectEn: text(160),
  bodyId: requiredText(4000),
  bodyEn: text(4000),
  active: bool,
});

export async function listNotificationTemplates(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "content.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const channelFilter = query.filters?.channel;
  const where: Prisma.NotificationTemplateWhereInput = {
    ...(q && {
      OR: [
        { event: { contains: q, mode: "insensitive" } },
        { nameId: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(channelFilter &&
      ["WHATSAPP", "EMAIL", "IN_APP"].includes(channelFilter) && {
        channel: channelFilter as "WHATSAPP" | "EMAIL" | "IN_APP",
      }),
  };

  const [rows, total] = await Promise.all([
    db.notificationTemplate.findMany({
      where,
      orderBy: [{ event: "asc" }, { channel: "asc" }],
      skip,
      take,
    }),
    db.notificationTemplate.count({ where }),
  ]);

  return listResult(rows, total, page);
}

export async function getNotificationTemplate(actor: Actor, id: string) {
  assertCan(actor.role, "content.manage");
  return db.notificationTemplate.findUnique({ where: { id } });
}

export function saveNotificationTemplate(actor: Actor, id: string, raw: unknown) {
  return mutate(actor, "content.manage", notificationTemplateInput, raw, (input) =>
    db.$transaction(async (tx) => {
      const before = await tx.notificationTemplate.findUnique({ where: { id } });
      if (!before) throw new NotFoundError();
      const row = await tx.notificationTemplate.update({
        where: { id },
        data: {
          nameId: input.nameId,
          nameEn: input.nameEn,
          subjectId: input.subjectId,
          subjectEn: input.subjectEn,
          bodyId: input.bodyId,
          bodyEn: input.bodyEn,
          active: input.active,
        },
      });
      await writeAudit(tx, actor, {
        action: "update",
        entity: "NotificationTemplate",
        entityId: id,
        before,
        after: row,
      });
      return id;
    }),
  );
}
