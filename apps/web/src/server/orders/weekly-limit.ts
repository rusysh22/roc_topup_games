import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { limitGameId, limitWeekStart } from "@/lib/orders/weekly-limit";

import type { Tx } from "../db";

export class WeeklyLimitError extends Error {}

/**
 * Tegakkan batas beli mingguan di dalam transaksi pembuatan order (D-056). Baris SKU dikunci
 * dulu, jadi dua permintaan bersamaan tidak bisa sama-sama lolos.
 *
 * Order yang batal, kedaluwarsa, atau sudah direfund tidak dihitung: jatahnya kembali otomatis.
 * Order yang masih menunggu pembayaran dihitung, supaya tidak bisa dibuat banyak lalu dibayar.
 */
export async function assertWeeklyLimitTx(
  tx: Tx,
  input: {
    skuId: string;
    limit: number;
    userId: string;
    account: Record<string, string>;
    /** Kunci field akun pertama di skema game. */
    idKey: string | undefined;
    now: Date;
  },
): Promise<void> {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  const table = Prisma.raw(`"${schema}"."Sku"`);
  await tx.$queryRaw(
    Prisma.sql`SELECT id FROM ${table} WHERE id = ${input.skuId} FOR NO KEY UPDATE`,
  );

  const lines = await tx.orderLine.findMany({
    where: {
      skuId: input.skuId,
      order: {
        createdAt: { gte: limitWeekStart(input.now) },
        status: { notIn: ["CANCELLED", "EXPIRED", "REFUNDED"] },
      },
    },
    select: { accountData: true, order: { select: { userId: true } } },
  });
  const gameId = limitGameId(input.account, input.idKey);
  const byUser = lines.filter((l) => l.order.userId === input.userId).length;
  const byGameId = gameId
    ? lines.filter((l) => limitGameId(l.accountData, input.idKey) === gameId).length
    : 0;
  if (Math.max(byUser, byGameId) >= input.limit) throw new WeeklyLimitError();
}
