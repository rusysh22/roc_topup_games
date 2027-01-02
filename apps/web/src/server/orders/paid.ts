import "server-only";

import type { Tx } from "../db";
import type { Actor } from "../audit";
import { can } from "../policy";

/** Pesanan kurang bayar / nominalnya belum pasti: hanya Finance & Owner yang boleh melanjutkan. */
export class PaymentIncompleteError extends Error {
  readonly code = "PAYMENT_INCOMPLETE";
}

type Client = Pick<Tx, "payment">;

/**
 * Dana yang benar-benar diterima untuk sebuah pesanan. `null` = belum bisa dipastikan
 * (gateway menyatakan lunas tanpa menyebut nominal). Refund SELALU memakai angka ini, bukan
 * total tagihan, supaya pesanan kurang bayar tidak dikembalikan penuh (D-075).
 */
export async function receivedAmount(client: Client, orderId: string): Promise<bigint | null> {
  const payment = await client.payment.findFirst({
    where: { orderId, status: "PAID" },
    orderBy: { createdAt: "asc" },
    select: { paidAmount: true },
  });
  return payment?.paidAmount ?? null;
}

/** Tolak mengirim item pesanan yang dananya kurang, kecuali diputuskan Finance/Owner. */
export async function assertPaymentComplete(
  client: Client,
  actor: Actor,
  order: { id: string; total: bigint },
): Promise<void> {
  if (order.total <= 0n || can(actor.role, "orders.refundManual")) return;
  const received = await receivedAmount(client, order.id);
  if (received === null || received < order.total) throw new PaymentIncompleteError();
}
