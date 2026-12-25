import "server-only";

import type { AccountOrderItem, AccountOrderStatus } from "@/components/account/parts";
import type { Locale } from "@/i18n/config";
import type { OrderStatus } from "@/generated/prisma/enums";

import { db } from "../db";
import { deriveOrderToken } from "../orders/tokens";
import { mediaUrl } from "../storage";

function mapOrderStatus(status: OrderStatus): AccountOrderStatus {
  if (status === "SUCCESS") return "success";
  if (status === "REFUNDED") return "refunded";
  if (status === "AWAITING_PAYMENT") return "pending";
  if (
    status === "PAID" ||
    status === "PROCESSING" ||
    status === "MANUAL_QUEUE" ||
    status === "ON_HOLD"
  ) {
    return "processing";
  }
  return "failed";
}

function summarizeAccount(accountData: unknown, nickname: string): string {
  const parts: string[] = [];
  if (typeof accountData === "object" && accountData !== null && !Array.isArray(accountData)) {
    for (const v of Object.values(accountData)) {
      if (typeof v === "string" && v.trim()) parts.push(v.trim());
    }
  }
  const idText = parts.join(" / ");
  if (nickname && idText) return `${nickname} · ${idText}`;
  return nickname || idText || "–";
}

export type AccountOrderFilters = {
  status?: AccountOrderStatus;
  gameSlug?: string;
  from?: string;
  to?: string;
  limit?: number;
};

export async function listUserOrders(
  userId: string,
  locale: Locale,
  limitOrFilters: number | AccountOrderFilters = 50,
): Promise<AccountOrderItem[]> {
  const opts: AccountOrderFilters =
    typeof limitOrFilters === "number" ? { limit: limitOrFilters } : limitOrFilters;
  const take = opts.limit ?? 50;

  const statusMap: Record<AccountOrderStatus, OrderStatus[]> = {
    success: ["SUCCESS"],
    processing: ["PAID", "PROCESSING", "MANUAL_QUEUE", "ON_HOLD"],
    pending: ["AWAITING_PAYMENT"],
    failed: ["FAILED", "EXPIRED", "CANCELLED"],
    refunded: ["REFUNDED"],
  };

  const createdAtFilter: { gte?: Date; lte?: Date } = {};
  if (opts.from && /^\d{4}-\d{2}-\d{2}$/.test(opts.from)) {
    createdAtFilter.gte = new Date(`${opts.from}T00:00:00+07:00`);
  }
  if (opts.to && /^\d{4}-\d{2}-\d{2}$/.test(opts.to)) {
    createdAtFilter.lte = new Date(`${opts.to}T23:59:59.999+07:00`);
  }

  const rows = await db.order.findMany({
    where: {
      userId,
      ...(opts.status && { status: { in: statusMap[opts.status] } }),
      ...(opts.gameSlug && { lines: { some: { game: { slug: opts.gameSlug } } } }),
      ...((createdAtFilter.gte || createdAtFilter.lte) && { createdAt: createdAtFilter }),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    include: {
      lines: {
        take: 1,
        include: {
          game: {
            select: { slug: true, initials: true, nameId: true, nameEn: true, coverKey: true },
          },
          sku: { select: { nameId: true, nameEn: true } },
        },
      },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { method: { select: { code: true, nameId: true, nameEn: true } } },
      },
    },
  });

  return rows.map((o) => {
    const line = o.lines[0];
    const pay = o.payments[0];
    const gameName = line
      ? locale !== "id" && line.game.nameEn
        ? line.game.nameEn
        : line.game.nameId
      : "–";
    const skuName = line
      ? locale !== "id" && line.sku.nameEn
        ? line.sku.nameEn
        : line.sku.nameId
      : "–";
    const methodLabel = pay
      ? pay.method.code === "BALANCE"
        ? "BALANCE"
        : locale !== "id" && pay.method.nameEn
          ? pay.method.nameEn
          : pay.method.nameId
      : "–";
    const token = deriveOrderToken(o.idempotencyKey);
    return {
      invoice: o.invoice,
      game: gameName,
      initials: line?.game.initials ?? "RD",
      slug: line?.game.slug ?? "",
      coverUrl: mediaUrl(line?.game.coverKey),
      item: skuName,
      account: summarizeAccount(line?.accountData, line?.nickname ?? ""),
      amount: o.total,
      method: methodLabel,
      status: mapOrderStatus(o.status),
      createdAt: o.createdAt,
      href: `/order/${encodeURIComponent(o.invoice)}?t=${encodeURIComponent(token)}`,
    };
  });
}

export async function listUserOrderGameOptions(
  userId: string,
  locale: Locale,
): Promise<{ slug: string; name: string }[]> {
  const lines = await db.orderLine.findMany({
    where: { order: { userId } },
    distinct: ["gameId"],
    select: { game: { select: { slug: true, nameId: true, nameEn: true } } },
  });
  return lines
    .map((l) => ({
      slug: l.game.slug,
      name: locale !== "id" && l.game.nameEn ? l.game.nameEn : l.game.nameId,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
