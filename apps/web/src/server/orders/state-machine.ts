import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { ALLOWED_TRANSITIONS } from "@/lib/orders/rules";

import type { Tx } from "../db";

export { ALLOWED_TRANSITIONS };

/**
 * State machine order tunggal — 05 §4, 04 DO-7.
 * Status order HANYA boleh berubah melalui `transitionOrder()` di dalam transaksi DB:
 * 1. Lock baris `Order` (`SELECT … FOR UPDATE`).
 * 2. Cek transisi diizinkan pada tabel `ALLOWED_TRANSITIONS`.
 * 3. Update status order + tulis `OrderEvent` append-only.
 * 4. Tulis baris `OutboxJob` bila ada side effect setelah commit.
 */

export class OrderNotFoundError extends Error {
  readonly code = "ORDER_NOT_FOUND";
}

export class InvalidTransitionError extends Error {
  readonly code = "INVALID_TRANSITION";
  constructor(
    readonly from: OrderStatus,
    readonly to: OrderStatus,
  ) {
    super(`Transisi tidak diizinkan: ${from} -> ${to}`);
  }
}

export type TransitionOutboxInput = {
  jobName: string;
  idempotencyKey: string;
  payload: Prisma.InputJsonValue;
  runAt?: Date;
};

export async function transitionOrder(
  tx: Tx,
  orderId: string,
  to: OrderStatus,
  actor: string,
  opts: {
    type?: string;
    data?: Prisma.InputJsonValue;
    outbox?: readonly TransitionOutboxInput[];
    paidAt?: Date;
    completedAt?: Date;
  } = {},
): Promise<{ from: OrderStatus; to: OrderStatus }> {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  const tableRef = Prisma.raw(`"${schema}"."Order"`);
  const locked = await tx.$queryRaw<{ id: string; status: OrderStatus }[]>(
    Prisma.sql`SELECT id, status FROM ${tableRef} WHERE id = ${orderId} FOR UPDATE`,
  );
  const current = locked[0];
  if (!current) throw new OrderNotFoundError();

  const from = current.status;
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new InvalidTransitionError(from, to);
  }

  const updated = await tx.order.update({
    where: { id: orderId },
    select: { channel: true },
    data: {
      status: to,
      ...(opts.paidAt && { paidAt: opts.paidAt }),
      ...(opts.completedAt && { completedAt: opts.completedAt }),
    },
  });

  await tx.orderEvent.create({
    data: {
      orderId,
      type: opts.type ?? `STATUS_${to}`,
      fromStatus: from,
      toStatus: to,
      actor,
      ...(opts.data !== undefined && { data: opts.data }),
    },
  });

  if (opts.outbox && opts.outbox.length > 0) {
    for (const job of opts.outbox) {
      await tx.outboxJob.upsert({
        where: { idempotencyKey: job.idempotencyKey },
        update: {},
        create: {
          jobName: job.jobName,
          idempotencyKey: job.idempotencyKey,
          payload: job.payload,
          runAt: job.runAt ?? new Date(),
        },
      });
    }
  }

  // API reseller: callback status final ke sistem reseller (D-042), dikirim setelah commit.
  if (updated?.channel === "API" && RESELLER_CALLBACK_STATUSES.includes(to)) {
    await tx.outboxJob.upsert({
      where: { idempotencyKey: `reseller-callback:${orderId}:${to}` },
      update: {},
      create: {
        jobName: "reseller-callback",
        idempotencyKey: `reseller-callback:${orderId}:${to}`,
        payload: { orderId, status: to },
      },
    });
  }

  return { from, to };
}

const RESELLER_CALLBACK_STATUSES: readonly OrderStatus[] = ["SUCCESS", "FAILED", "REFUNDED"];
