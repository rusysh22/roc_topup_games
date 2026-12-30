import "server-only";

import type { AccountOrderItem, AccountOrderStatus } from "@/components/account/parts";
import type { Locale } from "@/i18n/config";
import type { OrderStatus } from "@/generated/prisma/enums";
import { OPEN_REFUND_STATUSES } from "@/lib/orders/refund";

import { db } from "../db";
import { deriveOrderToken } from "../orders/tokens";
import { mediaUrl } from "../storage";

function mapOrderStatus(status: OrderStatus): AccountOrderStatus {
  if (status === "SUCCESS") return "success";
  if (status === "REFUNDED") return "refunded";
  if (status === "AWAITING_PAYMENT") return "pending";
  if (status === "EXPIRED") return "expired";
  if (status === "CANCELLED") return "cancelled";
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

/** Tab daftar pesanan; kedaluwarsa & dibatalkan masuk tab "Batal & gagal". */
export type AccountOrderTab = Exclude<AccountOrderStatus, "expired" | "cancelled">;

export type AccountOrderFilters = {
  status?: AccountOrderTab;
  gameSlug?: string;
  from?: string;
  to?: string;
  /** Hanya pesanan berhasil yang mendapat potongan kode promo / poin (isi angka "Total hemat"). */
  savedOnly?: boolean;
  limit?: number;
};

const STATUS_MAP: Record<Exclude<AccountOrderTab, "refunded">, OrderStatus[]> = {
  success: ["SUCCESS"],
  processing: ["PAID", "PROCESSING", "MANUAL_QUEUE", "ON_HOLD"],
  pending: ["AWAITING_PAYMENT"],
  failed: ["FAILED", "EXPIRED", "CANCELLED"],
};

/** Tab Refund: dana sudah kembali + semua pengajuan (diproses maupun ditolak), D-068. */
const REFUND_WHERE = {
  OR: [{ status: "REFUNDED" as const }, { refundRequest: { isNot: null } }],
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
    ...(opts.status === "refunded"
      ? REFUND_WHERE
      : opts.status && { status: { in: STATUS_MAP[opts.status] } }),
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
      refundRequest: { select: { status: true } },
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
      unpaid: !o.paidAt && (o.status === "EXPIRED" || o.status === "CANCELLED"),
      refund: o.refundRequest?.status,
      createdAt: o.createdAt,
      href: `/order/${encodeURIComponent(o.invoice)}?t=${encodeURIComponent(token)}`,
    };
  });
}

export type OrderStatusCounts = Record<AccountOrderTab | "all", number>;

/**
 * Jumlah pesanan per tab dengan filter game & tanggal yang sama (status diabaikan). Pesanan
 * selesai yang sedang diajukan refund terhitung di "Selesai" dan juga di "Refund".
 */
export async function countUserOrders(
  userId: string,
  filters: Pick<AccountOrderFilters, "gameSlug" | "from" | "to" | "savedOnly"> = {},
): Promise<OrderStatusCounts> {
  const [groups, refunded] = await Promise.all([
    db.order.groupBy({
      by: ["status"],
      where: orderWhere(userId, { ...filters, status: undefined }),
      _count: { _all: true },
    }),
    db.order.count({ where: orderWhere(userId, { ...filters, status: "refunded" }) }),
  ]);
  const out = { all: 0, success: 0, processing: 0, pending: 0, failed: 0, refunded };
  for (const g of groups) {
    const status = mapOrderStatus(g.status);
    if (status === "expired" || status === "cancelled") out.failed += g._count._all;
    else if (status !== "refunded") out[status] += g._count._all;
    out.all += g._count._all;
  }
  return out;
}

export type AccountTotals = {
  spent: bigint;
  saved: bigint;
  toppedUp: bigint;
  completed: number;
  /** Dana pesanan yang sudah dikembalikan. */
  refunded: bigint;
  /** Pengajuan refund yang masih menunggu toko. */
  refundsOpen: number;
};

/**
 * Total sepanjang waktu. Belanja & hemat hanya dari pesanan berhasil (yang batal/dikembalikan
 * tidak dihitung); hemat = potongan kode promo + poin yang tercatat di pesanan.
 */
export async function getAccountTotals(userId: string): Promise<AccountTotals> {
  const [orders, topups, refunds, refundsOpen] = await Promise.all([
    db.order.aggregate({
      where: { userId, status: "SUCCESS" },
      _sum: { total: true, promoDiscount: true, pointsDiscount: true },
      _count: { _all: true },
    }),
    db.walletTopup.aggregate({ where: { userId, status: "PAID" }, _sum: { amount: true } }),
    db.order.aggregate({ where: { userId, status: "REFUNDED" }, _sum: { total: true } }),
    db.refundRequest.count({
      where: { order: { userId }, status: { in: [...OPEN_REFUND_STATUSES] } },
    }),
  ]);
  return {
    spent: orders._sum.total ?? 0n,
    saved: (orders._sum.promoDiscount ?? 0n) + (orders._sum.pointsDiscount ?? 0n),
    toppedUp: topups._sum.amount ?? 0n,
    completed: orders._count._all,
    refunded: refunds._sum.total ?? 0n,
    refundsOpen,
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
