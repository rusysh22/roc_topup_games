import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { sealMac } from "@/lib/pii/crypto";

import { db } from "../db";
import { dbTable } from "../db-table";

/**
 * Segel rantai untuk data yang tidak boleh diubah (D-076).
 *
 * Kunci database (trigger) menolak perubahan dari aplikasi dan SQL biasa. Orang dengan hak penuh
 * atas database masih bisa mematikan trigger itu, jadi tiap baris juga disegel: HMAC isi baris,
 * dirangkai dengan segel sebelumnya. Mengubah, menghapus, atau menukar satu baris membuat segelnya
 * tidak cocok, dan segel baru tidak bisa dibuat tanpa kunci rahasia server.
 */
export const SEAL_SOURCES = [
  "Order",
  "Payment",
  "OrderEvent",
  "WalletEntry",
  "PointEntry",
  "AuditLog",
] as const;
export type SealSource = (typeof SEAL_SOURCES)[number];

export const GENESIS = "GENESIS";
const BATCH = 500;
/** Job tiap menit hanya melihat baris baru; sisanya (mis. impor data lama) disapu job harian. */
const RECENT_MS = 2 * 86_400_000;

/** JSON dengan urutan kunci tetap, sehingga isi yang sama selalu menghasilkan segel yang sama. */
export function canonicalJson(value: unknown): string {
  if (typeof value === "bigint") return `"${value}"`;
  if (value instanceof Date) return `"${value.toISOString()}"`;
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object" && value !== null) {
    return `{${Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

export const rowHash = (source: SealSource, row: unknown) =>
  sealMac(`row:${source}:${canonicalJson(row)}`);
export const chainHash = (prev: string, source: string, rowId: string, hash: string) =>
  sealMac(`chain:${prev}:${source}:${rowId}:${hash}`);

/** Isi yang disegel. Kolom yang memang boleh berubah (status, nomor HP terenkripsi) tidak ikut. */
export async function loadSealedRows(
  source: SealSource,
  ids: readonly string[],
): Promise<{ id: string }[]> {
  const where = { id: { in: [...ids] } };
  switch (source) {
    case "Order":
      return db.order.findMany({
        where,
        select: {
          id: true,
          invoice: true,
          tier: true,
          subtotal: true,
          fee: true,
          promoDiscount: true,
          pointsUsed: true,
          pointsDiscount: true,
          total: true,
          idempotencyKey: true,
          channel: true,
          createdAt: true,
          lines: {
            orderBy: { id: "asc" },
            select: {
              id: true,
              skuId: true,
              gameId: true,
              qty: true,
              unitPrice: true,
              costPrice: true,
              accountData: true,
            },
          },
        },
      });
    case "Payment":
      return db.payment.findMany({
        where,
        select: {
          id: true,
          orderId: true,
          methodId: true,
          gateway: true,
          amount: true,
          paidAmount: true,
          paidAt: true,
          status: true,
          createdAt: true,
        },
      });
    case "OrderEvent":
      return db.orderEvent.findMany({ where });
    case "WalletEntry":
      return db.walletEntry.findMany({ where });
    case "PointEntry":
      return db.pointEntry.findMany({ where });
    case "AuditLog":
      return db.auditLog.findMany({ where });
  }
}

async function unsealedIds(source: SealSource, since: Date | null): Promise<string[]> {
  // Pembayaran baru bermakna setelah lunas; sejak itu barisnya terkunci.
  const paidOnly = source === "Payment" ? Prisma.sql`AND r."status" = 'PAID'` : Prisma.empty;
  const time = Prisma.raw(source === "Payment" ? `r."updatedAt"` : `r."createdAt"`);
  const recent = since ? Prisma.sql`AND ${time} >= ${since}` : Prisma.empty;
  const rows = await db.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT r."id" FROM ${dbTable(source)} r
    WHERE NOT EXISTS (
      SELECT 1 FROM ${dbTable("IntegritySeal")} s
      WHERE s."source" = ${source} AND s."rowId" = r."id"
    ) ${paidOnly} ${recent}
    ORDER BY r."createdAt", r."id" LIMIT ${BATCH}`);
  return rows.map((r) => r.id);
}

/**
 * Segel baris yang belum bersegel. Dijalankan di luar transaksi uang agar checkout tidak saling
 * menunggu. Dua penyegel bersamaan aman: `prevHash` unik, yang kalah berhenti dan mencoba lagi
 * pada putaran berikutnya.
 */
export async function sealNewRows(
  opts: { full?: boolean; now?: Date; budgetMs?: number } = {},
): Promise<{ sealed: number; headSeq: number; headHash: string }> {
  const started = Date.now();
  const budget = opts.budgetMs ?? 10_000;
  const since = opts.full ? null : new Date((opts.now ?? new Date()).getTime() - RECENT_MS);
  const head = await db.integritySeal.findFirst({
    orderBy: { seq: "desc" },
    select: { seq: true, hash: true },
  });
  let prev = head?.hash ?? GENESIS;
  let sealed = 0;

  outer: for (const source of SEAL_SOURCES) {
    for (;;) {
      if (Date.now() - started > budget) break outer;
      const ids = await unsealedIds(source, since);
      if (ids.length === 0) break;
      const rows = new Map((await loadSealedRows(source, ids)).map((r) => [r.id, r]));
      const data = [];
      for (const id of ids) {
        const row = rows.get(id);
        if (!row) continue;
        const hash = rowHash(source, row);
        const link = chainHash(prev, source, id, hash);
        data.push({ source, rowId: id, rowHash: hash, prevHash: prev, hash: link });
        prev = link;
      }
      try {
        await db.integritySeal.createMany({ data });
      } catch (err) {
        if ((err as { code?: unknown }).code !== "P2002") throw err;
        break outer;
      }
      sealed += data.length;
      if (ids.length < BATCH) break;
    }
  }
  const last = await db.integritySeal.findFirst({
    orderBy: { seq: "desc" },
    select: { seq: true, hash: true },
  });
  return { sealed, headSeq: last?.seq ?? 0, headHash: last?.hash ?? "" };
}
