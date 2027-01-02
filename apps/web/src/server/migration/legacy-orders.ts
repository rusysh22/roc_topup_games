import "server-only";

import type { PaymentGroup } from "@/generated/prisma/enums";
import type { LegacyTables } from "@/lib/migration/legacy-dump";
import {
  cleanName,
  mapOrder,
  parseWib,
  safeAccountData,
  text,
  toRupiah,
  type MappedOrder,
  type OrderSkip,
} from "@/lib/migration/legacy-map";

import { db } from "../db";
import { deriveOrderToken, hashOrderToken } from "../orders/tokens";
import { archiveSkuKey, chunked, gameKey, skuKey, type CatalogPlan } from "./legacy-catalog";

/**
 * Migrasi riwayat pesanan MapleCGG (D-050). Hanya pesanan yang sudah final; tidak menyentuh
 * ledger saldo/poin (saldo akhir diimpor lewat `legacy-import.ts`) dan tidak membuat job/notifikasi.
 *
 * - `channel = LEGACY`; `paidAt` dikosongkan karena situs lama tidak mencatat waktu bayar, supaya
 *   rata-rata waktu kirim di beranda & dashboard tidak dihitung dari angka yang tidak ada.
 * - Idempoten: ID & kunci idempotensi diturunkan dari invoice; baris yang sudah ada dilewati.
 */
export const LEGACY_CHANNEL = "LEGACY";

export type PlannedOrder = MappedOrder & {
  accountData: Record<string, string>;
  skuId: string;
  skuKnown: boolean;
};
export type OrderPlan = {
  orders: PlannedOrder[];
  skipped: Record<OrderSkip, number>;
  byStatus: Record<MappedOrder["status"], { count: number; total: bigint }>;
  /** Milik akun internal (D-054): bagian dari `byStatus`, tetapi bukan omzet. */
  internal: { count: number; successTotal: bigint };
  accountDataKept: number;
  withoutPhone: number;
};

export function planOrders(
  t: LegacyTables,
  catalog: CatalogPlan,
  excluded: ReadonlySet<string>,
): OrderPlan {
  const asOf = new Date(
    t.pesanan!.reduce((max, r) => Math.max(max, parseWib(r.tanggal)?.getTime() ?? 0), 0),
  );
  const skuIds = new Set(catalog.skus.map((s) => s.data.id));
  const plan: OrderPlan = {
    orders: [],
    skipped: { EXCLUDED_USER: 0, NOT_PRODUCT: 0, IN_PROGRESS: 0, INVALID: 0 },
    byStatus: {
      SUCCESS: { count: 0, total: 0n },
      REFUNDED: { count: 0, total: 0n },
      CANCELLED: { count: 0, total: 0n },
    },
    internal: { count: 0, successTotal: 0n },
    accountDataKept: 0,
    withoutPhone: 0,
  };
  for (const row of t.pesanan!) {
    const o = mapOrder(row, { excluded, asOf });
    if (typeof o === "string") {
      plan.skipped[o]++;
      continue;
    }
    const accountData = safeAccountData(row.data, catalog.forms.get(o.legacyGameId) ?? null);
    const skuKnown = skuIds.has(skuKey(o.legacySkuId));
    plan.orders.push({
      ...o,
      accountData,
      skuKnown,
      skuId: skuKnown ? skuKey(o.legacySkuId) : archiveSkuKey(o.legacyGameId),
    });
    plan.byStatus[o.status].count++;
    plan.byStatus[o.status].total += o.total;
    if (o.internal) {
      plan.internal.count++;
      if (o.status === "SUCCESS") plan.internal.successTotal += o.total;
    }
    if (Object.keys(accountData).length > 0) plan.accountDataKept++;
    if (!o.phone) plan.withoutPhone++;
  }
  return plan;
}

const GROUP_BY_JENIS: Record<string, PaymentGroup> = {
  "0": "BALANCE",
  "1": "QRIS",
  "2": "VA",
  "3": "EWALLET",
  "4": "RETAIL",
  "5": "VA",
  "6": "EWALLET",
};

/** Metode bayar lama dicatat nonaktif: hanya untuk label di riwayat. */
async function ensureMethods(t: LegacyTables, orders: readonly PlannedOrder[]) {
  const used = new Set(orders.map((o) => o.methodId));
  const known = new Map(t.metode_pembayaran!.map((m) => [text(m.id), m]));
  const methods = new Map(
    [...used].map((id) => {
      const m = known.get(id);
      return [
        id,
        {
          id: `legacy_method_${id}`,
          code: `LEGACY_${id}`,
          group: GROUP_BY_JENIS[text(m?.jenis_pembayaran)] ?? ("QRIS" as PaymentGroup),
          gateway: "LEGACY",
          nameId: m ? cleanName(m.nama).slice(0, 60) : "Metode lama",
          active: false,
          sortOrder: 9000,
        },
      ] as const;
    }),
  );
  await db.paymentMethod.createMany({ data: [...methods.values()], skipDuplicates: true });
  return methods;
}

/** Kecil + batas waktu longgar: DB yang sedang sibuk tidak menghentikan impor di tengah. */
const BATCH = 250;

export async function importOrders(
  t: LegacyTables,
  plan: OrderPlan,
  /** ID lama → ID pengguna baru. */
  users: ReadonlyMap<string, { id: string; email: string }>,
  onProgress?: (done: number, total: number) => void,
): Promise<{ created: number; existing: number }> {
  const methods = await ensureMethods(t, plan.orders);
  let created = 0;
  let seen = 0;
  await chunked(plan.orders, BATCH, async (part) => {
    const present = new Set(
      (
        await db.order.findMany({
          where: { invoice: { in: part.map((o) => o.invoice) } },
          select: { invoice: true },
        })
      ).map((o) => o.invoice),
    );
    const fresh = part.filter((o) => !present.has(o.invoice));
    if (fresh.length > 0) {
      const paid = (o: PlannedOrder) => o.status !== "CANCELLED";
      const id = (o: PlannedOrder) => `legacy_order_${o.legacyId}`;
      // Satu transaksi per kelompok: pesanan tidak pernah tersimpan tanpa baris & pembayarannya.
      await db.$transaction(
        async (tx) => {
          await tx.order.createMany({
            data: fresh.map((o) => {
              const user = o.legacyUserId ? users.get(o.legacyUserId) : undefined;
              const idempotencyKey = `legacy:${o.invoice}`;
              return {
                id: id(o),
                invoice: o.invoice,
                publicTokenHash: hashOrderToken(deriveOrderToken(idempotencyKey)),
                idempotencyKey,
                userId: user?.id ?? null,
                email: user?.email ?? "",
                phone: o.phone,
                status: o.status,
                tier: "COMMON" as const,
                internal: o.internal,
                subtotal: o.total,
                fee: 0n,
                total: o.total,
                channel: LEGACY_CHANNEL,
                expiresAt: o.createdAt,
                completedAt: o.status === "SUCCESS" ? o.createdAt : null,
                createdAt: o.createdAt,
                updatedAt: o.createdAt,
              };
            }),
          });
          await tx.orderLine.createMany({
            data: fresh.map((o) => ({
              id: `legacy_line_${o.legacyId}`,
              orderId: id(o),
              skuId: o.skuId,
              gameId: gameKey(o.legacyGameId),
              unitPrice: o.total,
              costPrice: o.cost,
              accountData: o.accountData,
              skuNameId: o.skuName,
              gameNameId: o.gameName,
              createdAt: o.createdAt,
            })),
          });
          await tx.payment.createMany({
            data: fresh.map((o) => {
              const m = methods.get(o.methodId)!;
              return {
                id: `legacy_pay_${o.legacyId}`,
                orderId: id(o),
                methodId: m.id,
                methodCode: m.code,
                methodGroup: m.group,
                gateway: "LEGACY",
                amount: o.total,
                paidAmount: paid(o) ? o.total : null,
                status: paid(o) ? ("PAID" as const) : ("EXPIRED" as const),
                expiresAt: o.createdAt,
                createdAt: o.createdAt,
                updatedAt: o.createdAt,
              };
            }),
          });
          await tx.orderEvent.createMany({
            data: fresh.map((o) => ({
              id: `legacy_event_${o.legacyId}`,
              orderId: id(o),
              type: "LEGACY_IMPORTED",
              toStatus: o.status,
              actor: "job:legacy-import",
              createdAt: o.createdAt,
            })),
          });
        },
        { maxWait: 30_000, timeout: 60_000 },
      );
      created += fresh.length;
    }
    seen += part.length;
    onProgress?.(seen, plan.orders.length);
  });
  return { created, existing: plan.orders.length - created };
}

/** Bandingkan jumlah & nilai per status di DB dengan rencana dari dump. */
export async function reconcileOrders(plan: OrderPlan) {
  const rows = await db.order.groupBy({
    by: ["status"],
    where: { channel: LEGACY_CHANNEL },
    _count: { _all: true },
    _sum: { total: true },
  });
  const lines = (Object.keys(plan.byStatus) as MappedOrder["status"][]).map((status) => {
    const row = rows.find((r) => r.status === status);
    return {
      status,
      dump: plan.byStatus[status],
      db: { count: row?._count._all ?? 0, total: row?._sum.total ?? 0n },
    };
  });
  return {
    lines,
    matches: lines.every((l) => l.dump.count === l.db.count && l.dump.total === l.db.total),
  };
}

/** Total saldo lama sekelompok akun (internal / ditahan), untuk laporan. */
export const sumBalances = (t: LegacyTables, ids: ReadonlySet<string>): bigint =>
  t
    .users!.filter((u) => ids.has(text(u.id)))
    .reduce((sum, u) => sum + (toRupiah(u.saldo) ?? 0n), 0n);
