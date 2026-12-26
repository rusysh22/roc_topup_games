import "server-only";

import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type { FeePaidBy, PaymentGroup } from "@/generated/prisma/enums";

import { writeAudit, type Actor } from "../audit";
import {
  listResult,
  mutate,
  NotFoundError,
  paging,
  searchTerm,
  type ListQuery,
} from "../catalog/common";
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

export const paymentMethodInput = z.object({
  code: z
    .string()
    .trim()
    .min(1, "required")
    .max(32, "tooLong")
    .regex(/^[A-Z0-9_-]+$/, "skuCode"),
  group: z.enum(["QRIS", "EWALLET", "VA", "RETAIL"]),
  gateway: requiredText(32),
  nameId: requiredText(60),
  nameEn: text(60),
  feeFlat: money,
  feeBp: int(0, 5000),
  feePaidBy: z.enum(["BUYER", "STORE"]),
  minAmount: money,
  maxAmount: money,
  expiryMinutes: int(5, 10080),
  sortOrder: int(0, 9999).default(0),
  active: bool,
});

export async function listCmsPaymentMethods(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "suppliers.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const where: Prisma.PaymentMethodWhereInput = {
    ...(q && {
      OR: [
        { code: { contains: q, mode: "insensitive" } },
        { nameId: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
        { gateway: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(f.group &&
      ["QRIS", "EWALLET", "VA", "RETAIL"].includes(f.group) && {
        group: f.group as PaymentGroup,
      }),
    ...(f.feePaidBy &&
      ["BUYER", "STORE"].includes(f.feePaidBy) && {
        feePaidBy: f.feePaidBy as FeePaidBy,
      }),
    ...(f.active === "yes" && { active: true }),
    ...(f.active === "no" && { active: false }),
  };

  const [rows, total] = await Promise.all([
    db.paymentMethod.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
      skip,
      take,
    }),
    db.paymentMethod.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getCmsPaymentMethod(actor: Actor, id: string) {
  assertCan(actor.role, "suppliers.manage");
  return db.paymentMethod.findUnique({ where: { id } });
}

export function saveCmsPaymentMethod(actor: Actor, id: string | null, raw: unknown) {
  return mutate(
    actor,
    "suppliers.manage",
    paymentMethodInput,
    raw,
    (input) =>
      db.$transaction(async (tx) => {
        if (!id) {
          const row = await tx.paymentMethod.create({ data: input });
          await writeAudit(tx, actor, {
            action: "create",
            entity: "PaymentMethod",
            entityId: row.id,
            after: row,
          });
          return row.id;
        }
        const before = await tx.paymentMethod.findUnique({ where: { id } });
        if (!before) throw new NotFoundError();
        const row = await tx.paymentMethod.update({ where: { id }, data: input });
        await writeAudit(tx, actor, {
          action: "update",
          entity: "PaymentMethod",
          entityId: id,
          before,
          after: row,
        });
        return id;
      }),
    "code",
  );
}

export async function toggleCmsPaymentMethods(
  actor: Actor,
  ids: readonly string[],
  active: boolean,
): Promise<number> {
  assertCan(actor.role, "suppliers.manage");
  if (ids.length === 0) return 0;
  return db.$transaction(async (tx) => {
    const rows = await tx.paymentMethod.findMany({ where: { id: { in: [...ids] } } });
    let count = 0;
    for (const r of rows) {
      if (r.active === active) continue;
      const updated = await tx.paymentMethod.update({
        where: { id: r.id },
        data: { active },
      });
      await writeAudit(tx, actor, {
        action: active ? "activate" : "deactivate",
        entity: "PaymentMethod",
        entityId: r.id,
        before: r,
        after: updated,
      });
      count += 1;
    }
    return count;
  });
}
