import "server-only";

import { normalizePhoneIntl } from "@/lib/checkout/account";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { maskPhone } from "@/lib/orders/rules";

import type { Actor } from "../audit";
import { listResult, paging, searchTerm, type ListQuery } from "../catalog/common";
import { db } from "../db";
import { assertCan, can } from "../policy";

export { maskPhone };

const VALID_STATUSES: readonly OrderStatus[] = [
  "AWAITING_PAYMENT",
  "PAID",
  "PROCESSING",
  "MANUAL_QUEUE",
  "ON_HOLD",
  "SUCCESS",
  "FAILED",
  "REFUNDED",
  "EXPIRED",
  "CANCELLED",
];

export async function listCmsOrders(
  actor: Actor,
  query: ListQuery = {},
  opts: { needsActionOnly?: boolean } = {},
) {
  assertCan(actor.role, "orders.view");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const showFullPhone = can(actor.role, "orders.viewFullPhone");

  const statusFilter =
    f.status && VALID_STATUSES.includes(f.status as OrderStatus)
      ? (f.status as OrderStatus)
      : undefined;

  const where: Prisma.OrderWhereInput = {
    ...(opts.needsActionOnly && {
      status: { in: ["ON_HOLD", "FAILED"] },
    }),
    ...(statusFilter && { status: statusFilter }),
    ...(f.method && {
      payments: { some: { methodCode: f.method } },
    }),
    ...(f.game && {
      lines: { some: { gameId: f.game } },
    }),
    ...(q && {
      OR: [
        { invoice: { contains: q, mode: "insensitive" as const } },
        // R12: nomor HP terenkripsi → cari nomor lengkap (08… / 62… / +62…) lewat sidik.
        ...(showFullPhone && searchPhone(q) ? [{ phone: searchPhone(q)! }] : []),
        {
          lines: {
            some: {
              OR: [
                { gameNameId: { contains: q, mode: "insensitive" } },
                { skuNameId: { contains: q, mode: "insensitive" } },
                { nickname: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        },
      ],
    }),
  };

  const [rows, total] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip,
      take,
      include: {
        lines: { take: 1 },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { method: { select: { nameId: true } } },
        },
      },
    }),
    db.order.count({ where }),
  ]);

  const masked = rows.map((r) => ({
    ...r,
    phone: showFullPhone ? r.phone : maskPhone(r.phone),
  }));
  return listResult(masked, total, page);
}

export async function getCmsOrder(actor: Actor, id: string) {
  assertCan(actor.role, "orders.view");
  const row = await db.order.findUnique({
    where: { id },
    include: {
      lines: {
        include: {
          game: { select: { slug: true, loginViaWhatsapp: true } },
          sku: {
            select: {
              code: true,
              deliveryType: true,
              suppliers: {
                where: { active: true, supplier: { active: true } },
                orderBy: { priority: "asc" },
                include: { supplier: { select: { id: true, code: true, name: true } } },
              },
            },
          },
          fulfillments: {
            orderBy: { attempt: "desc" },
            include: { supplier: { select: { id: true, code: true, name: true } } },
          },
          manualTask: {
            include: { assignee: { select: { id: true, name: true } } },
          },
        },
      },
      payments: {
        orderBy: { createdAt: "desc" },
        include: { method: { select: { nameId: true, nameEn: true } } },
      },
      events: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!row) return null;
  const showFullPhone = can(actor.role, "orders.viewFullPhone");
  return {
    ...row,
    phone: showFullPhone ? row.phone : maskPhone(row.phone),
  };
}

/** Kata kunci CMS yang berupa nomor HP lengkap → digit E.164 (untuk pencarian persis). */
function searchPhone(q: string): string | null {
  const digits = q.replace(/[^\d+]/g, "");
  if (digits.replace(/\D/g, "").length < 8) return null;
  return (
    normalizePhoneIntl("62", digits) ??
    normalizePhoneIntl(digits.replace(/^\+/, "").slice(0, 2), digits)
  );
}
