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
  /** Hanya pesanan berhasil yang mendapat potongan kode promo / poin (isi angka "Total hemat"). */
  savedOnly?: boolean;
  limit?: number;
};

const STATUS_MAP: Record<AccountOrderStatus, OrderStatus[]> = {
  success: ["SUCCESS"],
  processing: ["PAID", "PROCESSING", "MANUAL_QUEUE", "ON_HOLD"],
  pending: ["AWAITING_PAYMENT"],
  failed: ["FAILED", "EXPIRED", "CANCELLED"],
  refunded: ["REFUNDED"],
};

/** Filter bersama daftar & jumlah per status, supaya angka tab selalu cocok dengan isinya. */
function orderWhere(userId: string, opts: AccountOrderFilters) {
  const createdAtFilter: { gte?: Date; lte?: Date } = {};
  if (opts.from && /^\d{4}-\d{2}-\d{2}$/.test(opts.from)) {
    createdAtFilter.gte = new Date(`${opts.from}T00:00:00+07:00`);
  }
  if (opts.to && /^\d{4}-\d{2}-\d{2}$/.test(opts.to)) {
    createdAtFilter.lte = new Date(`${opts.to}T23:59:59.999+07:00`);
  }

  return {
    userId,
    ...(opts.status && { status: { in: STATUS_MAP[opts.status] } }),
    ...(opts.gameSlug && { lines: { some: { game: { slug: opts.gameSlug } } } }),
    ...(opts.savedOnly && {
      AND: [
        { status: "SUCCESS" as const },
        { OR: [{ promoDiscount: { gt: 0n } }, { pointsDiscount: { gt: 0n } }] },
      ],
    }),
    ...((createdAtFilter.gte || createdAtFilter.lte) && { createdAt: createdAtFilter }),
  };
}

export async function listUserOrders(
  userId: string,
  locale: Locale,
  limitOrFilters: number | AccountOrderFilters = 50,
): Promise<AccountOrderItem[]> {
  const opts: AccountOrderFilters =
    typeof limitOrFilters === "number" ? { limit: limitOrFilters } : limitOrFilters;
  const take = opts.limit ?? 50;

  const rows = await db.order.findMany({
    where: orderWhere(userId, opts),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    include: {
      lines: {
        take: 1,
        include: {
          game: {
            select: { slug: true, initials: true, coverKey: true },
          },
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
      ? locale !== "id" && line.gameNameEn
        ? line.gameNameEn
        : line.gameNameId
      : "–";
    // Nama saat dibeli (terkunci di OrderLine): produk bisa berganti nama atau diarsipkan.
    const skuName = line
      ? locale !== "id" && line.skuNameEn
        ? line.skuNameEn
        : line.skuNameId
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
      saved: o.status === "SUCCESS" ? o.promoDiscount + o.pointsDiscount : 0n,
      method: methodLabel,
      status: mapOrderStatus(o.status),
      createdAt: o.createdAt,
      href: `/order/${encodeURIComponent(o.invoice)}?t=${encodeURIComponent(token)}`,
    };
  });
}

export type OrderStatusCounts = Record<AccountOrderStatus | "all", number>;

/** Jumlah pesanan per status dengan filter game & tanggal yang sama (status diabaikan). */
export async function countUserOrders(
  userId: string,
  filters: Pick<AccountOrderFilters, "gameSlug" | "from" | "to" | "savedOnly"> = {},
): Promise<OrderStatusCounts> {
  const groups = await db.order.groupBy({
    by: ["status"],
    where: orderWhere(userId, { ...filters, status: undefined }),
    _count: { _all: true },
  });
  const out = { all: 0, success: 0, processing: 0, pending: 0, failed: 0, refunded: 0 };
  for (const g of groups) {
    out[mapOrderStatus(g.status)] += g._count._all;
    out.all += g._count._all;
  }
  return out;
}

export type AccountTotals = { spent: bigint; saved: bigint; toppedUp: bigint; completed: number };

/**
 * Total sepanjang waktu. Belanja & hemat hanya dari pesanan berhasil (yang batal/dikembalikan
 * tidak dihitung); hemat = potongan kode promo + poin yang tercatat di pesanan.
 */
export async function getAccountTotals(userId: string): Promise<AccountTotals> {
  const [orders, topups] = await Promise.all([
    db.order.aggregate({
      where: { userId, status: "SUCCESS" },
      _sum: { total: true, promoDiscount: true, pointsDiscount: true },
      _count: { _all: true },
    }),
    db.walletTopup.aggregate({ where: { userId, status: "PAID" }, _sum: { amount: true } }),
  ]);
  return {
    spent: orders._sum.total ?? 0n,
    saved: (orders._sum.promoDiscount ?? 0n) + (orders._sum.pointsDiscount ?? 0n),
    toppedUp: topups._sum.amount ?? 0n,
    completed: orders._count._all,
  };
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
