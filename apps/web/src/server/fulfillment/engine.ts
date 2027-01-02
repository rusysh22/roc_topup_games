import "server-only";

import { createHash } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { ALLOWED_TRANSITIONS, CHECK_STATUS_DELAYS_MS, RETRY_DELAYS_MS } from "@/lib/orders/rules";

import { ensureAdminAlert } from "../alerts";
import { db, type Tx } from "../db";
import { enqueueOrderNotificationTx } from "../notifications/order-events";
import { dispatchNotificationPayload } from "../notifications/service";
import { transitionOrder } from "../orders/state-machine";
import { earnPointsForOrder } from "../points/ledger";
import { CALLBACK_MAX_ATTEMPTS, deliverResellerCallback } from "../reseller/api";
import { maybeAutoRefundFailedOrder } from "../wallet/refund";

import { getSupplierAdapter } from "./registry";
import type { PurchaseErrorKind, PurchaseResult } from "./types";

/**
 * Mesin pengiriman (fulfillment) — 10 §2.3, 02 §7.4, Batch 06.
 * - `fulfillOrder()` idempoten: aman dipanggil berulang oleh outbox / retry / admin CMS.
 * - Panggilan ke supplier (`adapter.purchase`) selalu DI LUAR transaksi DB.
 * - Mendukung antrean manual (`ManualTask`), retry backoff (30s / 2m / 10m),
 *   supplier cadangan saat saldo habis, callback bertanda tangan, dan checkStatus (2/5/15/30m).
 */

export { CHECK_STATUS_DELAYS_MS, RETRY_DELAYS_MS };

export type FulfillOutcome = {
  ok: boolean;
  status:
    | "SKIPPED"
    | "MANUAL_QUEUE"
    | "ALREADY_SUCCESS"
    | "ALREADY_PENDING"
    | "SUCCESS"
    | "PENDING"
    | "RETRYING"
    | "FAILED";
  orderStatus?: OrderStatus;
  fulfillmentId?: string;
  attemptRef?: string;
  errorKind?: string;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002"
  );
}

function accountRecord(json: unknown): Record<string, string> {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(json)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

function redactedAccount(account: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(account)) {
    out[k] = v.length <= 4 ? v : `${v.slice(0, 3)}•••${v.slice(-2)}`;
  }
  return out;
}

async function lockOrder(
  tx: Tx,
  orderId: string,
): Promise<{ id: string; status: OrderStatus } | null> {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  const tableRef = Prisma.raw(`"${schema}"."Order"`);
  const rows = await tx.$queryRaw<{ id: string; status: OrderStatus }[]>(
    Prisma.sql`SELECT id, status FROM ${tableRef} WHERE id = ${orderId} FOR UPDATE`,
  );
  return rows[0] ?? null;
}

const canCheckStatus = (adapterCode: string | undefined) =>
  Boolean(adapterCode && getSupplierAdapter(adapterCode));

/** Jadwalkan cek status pertama (idempoten per percobaan). */
async function scheduleFirstCheck(tx: Tx, fulfillmentId: string, now: Date): Promise<void> {
  await tx.outboxJob.upsert({
    where: { idempotencyKey: `chk:${fulfillmentId}:0` },
    update: {},
    create: {
      jobName: "check-fulfillment",
      idempotencyKey: `chk:${fulfillmentId}:0`,
      payload: { fulfillmentId, step: 0 },
      runAt: new Date(now.getTime() + CHECK_STATUS_DELAYS_MS[0]),
    },
  });
}

/**
 * Supplier mengirim barang untuk pesanan yang sudah ditutup (direfund / percobaan dianggap gagal).
 * Status tidak diubah otomatis: admin memutuskan, tetapi tidak boleh lewat tanpa jejak (D-075).
 */
async function recordLateSuccess(
  tx: Tx,
  input: {
    orderId: string;
    status: OrderStatus;
    attemptRef: string;
    serial: string;
    actor: string;
  },
): Promise<void> {
  await tx.orderEvent.create({
    data: {
      orderId: input.orderId,
      type: "FULFILL_LATE_SUCCESS",
      fromStatus: input.status,
      toStatus: input.status,
      actor: input.actor,
      data: { attemptRef: input.attemptRef, serial: input.serial },
    },
  });
  await ensureAdminAlert(tx, {
    type: "SUPPLIER_LATE_SUCCESS",
    severity: "CRITICAL",
    entity: "Order",
    entityId: input.orderId,
    title: "Item terkirim setelah pesanan ditutup",
    message: `Ref ${input.attemptRef}: supplier menyatakan sukses. Cek sebelum mengirim ulang atau mengembalikan dana.`,
  });
}

/**
 * Jalankan pengiriman untuk seluruh line dalam satu order.
 */
export async function fulfillOrder(
  orderId: string,
  opts: {
    preferredSupplierId?: string;
    excludeSupplierIds?: string[];
    /** Bila semua supplier sudah dicoba, pakai lagi supplier utama (retry gangguan sementara). */
    reuseExcluded?: boolean;
    forceRetry?: boolean;
    actor?: string;
    now?: Date;
  } = {},
): Promise<FulfillOutcome> {
  const now = opts.now ?? new Date();
  const actor = opts.actor ?? "job:fulfill";
  const excluded = new Set(opts.excludeSupplierIds ?? []);

  type PreparedCall = {
    fulfillmentId: string;
    attemptRef: string;
    attempt: number;
    supplierId: string;
    supplierCode: string;
    supplierName: string;
    adapterCode: string;
    skuCode: string;
    costPrice: bigint;
    account: Record<string, string>;
    orderLineId: string;
    customerIp: string;
  };

  type PrepResult =
    { kind: "done"; outcome: FulfillOutcome } | { kind: "call"; call: PreparedCall };

  const prep = await db.$transaction(async (tx): Promise<PrepResult> => {
    const locked = await lockOrder(tx, orderId);
    if (!locked) {
      return { kind: "done", outcome: { ok: false, status: "SKIPPED" } };
    }

    const allowedStart =
      locked.status === "PAID" ||
      locked.status === "PROCESSING" ||
      locked.status === "MANUAL_QUEUE" ||
      (opts.forceRetry === true && (locked.status === "FAILED" || locked.status === "ON_HOLD"));

    if (!allowedStart) {
      return {
        kind: "done",
        outcome: { ok: true, status: "SKIPPED", orderStatus: locked.status },
      };
    }

    const lines = await tx.orderLine.findMany({
      where: { orderId },
      orderBy: { createdAt: "asc" },
      include: {
        sku: {
          include: {
            suppliers: {
              where: { active: true, supplier: { active: true } },
              orderBy: { priority: "asc" },
              include: { supplier: true },
            },
          },
        },
        game: { select: { loginViaWhatsapp: true } },
        order: { select: { ip: true } },
        manualTask: true,
        fulfillments: {
          orderBy: { attempt: "desc" },
          include: { supplier: { select: { adapter: true } } },
        },
      },
    });

    const line = lines[0];
    if (!line) {
      return {
        kind: "done",
        outcome: { ok: false, status: "SKIPPED", orderStatus: locked.status },
      };
    }

    // Tandai outbox awal selesai bila masih PENDING.
    await tx.outboxJob.updateMany({
      where: { idempotencyKey: `fulfill:${orderId}`, status: "PENDING" },
      data: { status: "DISPATCHED", dispatchedAt: now },
    });

    // Jalur MANUAL: buat ManualTask + pindahkan ke MANUAL_QUEUE.
    // Game login (D-055) selalu manual: supplier tidak punya data akunnya.
    if (line.sku.deliveryType === "MANUAL" || line.game.loginViaWhatsapp) {
      const slaDueAt = new Date(now.getTime() + Math.max(15, line.sku.manualSlaMinutes) * 60_000);
      if (!line.manualTask) {
        await tx.manualTask.create({
          data: {
            orderLineId: line.id,
            status: "WAITING",
            slaDueAt,
          },
        });
      }
      if (locked.status !== "MANUAL_QUEUE") {
        await transitionOrder(tx, orderId, "MANUAL_QUEUE", actor, {
          type: "MANUAL_QUEUED",
          data: { lineId: line.id, slaDueAt: slaDueAt.toISOString() },
        });
      }
      return {
        kind: "done",
        outcome: { ok: true, status: "MANUAL_QUEUE", orderStatus: "MANUAL_QUEUE" },
      };
    }

    // Jalur AUTO: cek idempotensi terlebih dahulu.
    if (line.fulfillments.some((f) => f.status === "SUCCESS")) {
      if (locked.status !== "SUCCESS") {
        await transitionOrder(tx, orderId, "SUCCESS", actor, {
          type: "FULFILL_SUCCESS",
          completedAt: now,
        });
      }
      return {
        kind: "done",
        outcome: { ok: true, status: "ALREADY_SUCCESS", orderStatus: "SUCCESS" },
      };
    }

    // Masih berjalan di supplier → tidak pernah dibeli lagi, termasuk saat dua admin menekan
    // "Proses ulang" bersamaan (`settleInFlight` sudah menutup yang terbukti gagal).
    const inFlight = line.fulfillments.find(
      (f) => f.status === "SENT" && (!opts.forceRetry || canCheckStatus(f.supplier?.adapter)),
    );
    if (inFlight) {
      return {
        kind: "done",
        outcome: {
          ok: true,
          status: "ALREADY_PENDING",
          orderStatus: locked.status,
          fulfillmentId: inFlight.id,
          attemptRef: inFlight.attemptRef,
        },
      };
    }

    // Pilih supplier: preferredSupplierId dulu, kalau tidak ada pilih prioritas terendah.
    const candidates = line.sku.suppliers;
    const chosen = opts.preferredSupplierId
      ? candidates.find((s) => s.supplierId === opts.preferredSupplierId)
      : (candidates.find((s) => !excluded.has(s.supplierId)) ??
        (opts.reuseExcluded ? candidates[0] : undefined));

    const adapter = chosen ? getSupplierAdapter(chosen.supplier.adapter) : null;
    const nextAttempt = (line.fulfillments[0]?.attempt ?? 0) + 1;
    const attemptRef = `${line.id}-a${nextAttempt}`;
    const acc = accountRecord(line.accountData);

    if (!chosen || !adapter) {
      if (locked.status !== "PROCESSING" && locked.status !== "FAILED") {
        await transitionOrder(tx, orderId, "PROCESSING", actor, { type: "FULFILL_STARTED" });
      }
      const failedRow = await tx.fulfillment.create({
        data: {
          orderLineId: line.id,
          supplierId: chosen?.supplierId ?? null,
          supplierCode: chosen?.supplierCode ?? "",
          attemptRef,
          status: "FAILED",
          attempt: nextAttempt,
          errorKind: "FINAL",
          lastError: chosen ? "ADAPTER_UNAVAILABLE" : "NO_ACTIVE_SUPPLIER",
          startedAt: now,
          finishedAt: now,
        },
      });
      await ensureAdminAlert(tx, {
        type: "FULFILL_FAILED",
        severity: "CRITICAL",
        entity: "Order",
        entityId: orderId,
        title: "Supplier tidak tersedia untuk pesanan",
        message: chosen
          ? `Adapter ${chosen.supplier.adapter} tidak aktif.`
          : `Tidak ada supplier aktif untuk SKU ${line.sku.code}.`,
      });
      if (locked.status !== "FAILED") {
        await transitionOrder(tx, orderId, "FAILED", actor, {
          type: "FULFILL_FAILED",
          data: { errorKind: "FINAL", reason: failedRow.lastError },
        });
        await maybeAutoRefundFailedOrder(tx, orderId, "system:auto-refund", now);
      }
      return {
        kind: "done",
        outcome: {
          ok: false,
          status: "FAILED",
          orderStatus: "FAILED",
          fulfillmentId: failedRow.id,
          errorKind: "FINAL",
        },
      };
    }

    if (locked.status !== "PROCESSING") {
      await transitionOrder(tx, orderId, "PROCESSING", actor, {
        type: "FULFILL_STARTED",
        data: {
          attempt: nextAttempt,
          supplier: chosen.supplier.code,
          supplierCode: chosen.supplierCode,
        },
      });
    }

    const fulfillment = await tx.fulfillment.create({
      data: {
        orderLineId: line.id,
        supplierId: chosen.supplierId,
        supplierCode: chosen.supplierCode,
        attemptRef,
        status: "SENT",
        attempt: nextAttempt,
        startedAt: now,
        requestPayload: {
          supplier: chosen.supplier.code,
          supplierCode: chosen.supplierCode,
          account: redactedAccount(acc),
        },
      },
    });
    // Dijadwalkan SEBELUM memanggil supplier: bila server mati di tengah pembelian, percobaan ini
    // tetap dicek dan pesanan tidak menggantung (D-075).
    await scheduleFirstCheck(tx, fulfillment.id, now);

    return {
      kind: "call",
      call: {
        fulfillmentId: fulfillment.id,
        attemptRef,
        attempt: nextAttempt,
        supplierId: chosen.supplierId,
        supplierCode: chosen.supplier.code,
        supplierName: chosen.supplier.name,
        adapterCode: chosen.supplier.adapter,
        skuCode: chosen.supplierCode,
        costPrice: chosen.costPrice,
        account: acc,
        orderLineId: line.id,
        customerIp: line.order.ip,
      },
    };
  });

  if (prep.kind === "done") return prep.outcome;

  const { call } = prep;
  const adapter = getSupplierAdapter(call.adapterCode);
  let res: PurchaseResult;
  try {
    if (!adapter) throw new Error("ADAPTER_UNAVAILABLE");
    res = await adapter.purchase({
      ref: call.attemptRef,
      supplierCode: call.skuCode,
      account: call.account,
      costPrice: call.costPrice,
      customerIp: call.customerIp || undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Supplier request failed";
    // Hasil pembelian tidak diketahui (koneksi putus): barang mungkin sudah terkirim, jadi dicek
    // lewat status, bukan dibeli ulang. Hanya adapter yang hilang yang pasti belum membeli.
    res = adapter
      ? { status: "PENDING", message, rawSummary: { status: "UNKNOWN", message } }
      : { status: "FAILED", errorKind: "TEMPORARY", message };
  }

  return applyPurchaseOutcome({
    fulfillmentId: call.fulfillmentId,
    orderId,
    result: res,
    actor: `supplier:${call.supplierCode}`,
    excludedSupplierIds: [...excluded, call.supplierId],
    now,
  });
}

/**
 * Terapkan hasil dari `purchase()`, callback webhook supplier, atau `getStatus()`.
 */
export async function applyPurchaseOutcome(input: {
  fulfillmentId: string;
  orderId: string;
  result: PurchaseResult;
  actor: string;
  excludedSupplierIds?: string[];
  now?: Date;
}): Promise<FulfillOutcome> {
  const now = input.now ?? new Date();
  const excluded = input.excludedSupplierIds ?? [];
  let shouldFallbackSupplier = false;

  const outcome = await db.$transaction(async (tx): Promise<FulfillOutcome> => {
    const locked = await lockOrder(tx, input.orderId);
    if (!locked) return { ok: false, status: "SKIPPED" };

    const f = await tx.fulfillment.findUnique({
      where: { id: input.fulfillmentId },
      include: { supplier: true },
    });
    if (!f) return { ok: false, status: "SKIPPED" };

    // Idempotensi: abaikan jika percobaan ini sudah berakhir SUCCESS/FAILED.
    if (f.status === "SUCCESS" || f.status === "FAILED") {
      if (f.status === "FAILED" && input.result.status === "SUCCESS") {
        await recordLateSuccess(tx, {
          orderId: input.orderId,
          status: locked.status,
          attemptRef: f.attemptRef,
          serial: input.result.serial ?? "",
          actor: input.actor,
        });
      }
      return {
        ok: true,
        status: "SKIPPED",
        orderStatus: locked.status,
        fulfillmentId: f.id,
        attemptRef: f.attemptRef,
      };
    }

    const r = input.result;
    const rawSummary = (r.rawSummary ?? { status: r.status }) as Prisma.InputJsonValue;

    if (r.status === "SUCCESS") {
      await tx.fulfillment.update({
        where: { id: f.id },
        data: {
          status: "SUCCESS",
          supplierRef: r.supplierRef ?? f.supplierRef,
          serial: r.serial ?? "",
          responsePayload: rawSummary,
          finishedAt: now,
          errorKind: "",
          lastError: "",
          nextRetryAt: null,
        },
      });

      if (f.supplier) {
        const line = await tx.orderLine.findUnique({
          where: { id: f.orderLineId },
          select: { costPrice: true },
        });
        const cost = line?.costPrice ?? 0n;
        const nextBalance = f.supplier.balance > cost ? f.supplier.balance - cost : 0n;
        await tx.supplier.update({
          where: { id: f.supplier.id },
          data: { balance: nextBalance },
        });
        if (f.supplier.lowBalanceThreshold > 0n && nextBalance <= f.supplier.lowBalanceThreshold) {
          await ensureAdminAlert(tx, {
            type: "LOW_BALANCE",
            severity: nextBalance === 0n ? "CRITICAL" : "WARNING",
            entity: "Supplier",
            entityId: f.supplier.id,
            title: `Saldo supplier ${f.supplier.name} rendah`,
            message: `Sisa saldo Rp ${nextBalance.toString()} di bawah ambang Rp ${f.supplier.lowBalanceThreshold.toString()}.`,
          });
        }
      }

      if (locked.status !== "SUCCESS" && !ALLOWED_TRANSITIONS[locked.status].includes("SUCCESS")) {
        await recordLateSuccess(tx, {
          orderId: input.orderId,
          status: locked.status,
          attemptRef: f.attemptRef,
          serial: r.serial ?? "",
          actor: input.actor,
        });
        return {
          ok: true,
          status: "SKIPPED",
          orderStatus: locked.status,
          fulfillmentId: f.id,
          attemptRef: f.attemptRef,
        };
      }
      if (locked.status !== "SUCCESS") {
        await transitionOrder(tx, input.orderId, "SUCCESS", input.actor, {
          type: "FULFILL_SUCCESS",
          completedAt: now,
          data: {
            fulfillmentId: f.id,
            attemptRef: f.attemptRef,
            serial: r.serial ?? "",
          },
        });
        await earnPointsForOrder(tx, input.orderId, now);
        await enqueueOrderNotificationTx(tx, {
          orderId: input.orderId,
          event: "ORDER_SUCCESS",
          jobKey: `order:${input.orderId}:success`,
          extraVars: { serial: r.serial || "-", status: "SUCCESS" },
        });
      }

      return {
        ok: true,
        status: "SUCCESS",
        orderStatus: "SUCCESS",
        fulfillmentId: f.id,
        attemptRef: f.attemptRef,
      };
    }

    if (r.status === "PENDING") {
      await tx.fulfillment.update({
        where: { id: f.id },
        data: {
          status: "SENT",
          supplierRef: r.supplierRef ?? f.supplierRef,
          responsePayload: rawSummary,
        },
      });
      await tx.orderEvent.create({
        data: {
          orderId: input.orderId,
          type: "FULFILL_PENDING",
          fromStatus: locked.status,
          toStatus: locked.status,
          actor: input.actor,
          data: { attemptRef: f.attemptRef, supplierRef: r.supplierRef ?? "" },
        },
      });
      await scheduleFirstCheck(tx, f.id, now);
      return {
        ok: true,
        status: "PENDING",
        orderStatus: locked.status,
        fulfillmentId: f.id,
        attemptRef: f.attemptRef,
      };
    }

    // FAILED dari supplier
    const kind: PurchaseErrorKind = r.errorKind ?? "FINAL";
    const msg = r.message ?? kind;

    if (kind === "TEMPORARY" && f.attempt <= RETRY_DELAYS_MS.length) {
      const delayMs = RETRY_DELAYS_MS[f.attempt - 1] ?? 600_000;
      const retryAt = new Date(now.getTime() + delayMs);
      await tx.fulfillment.update({
        where: { id: f.id },
        data: {
          status: "RETRYING",
          errorKind: kind,
          lastError: msg,
          responsePayload: rawSummary,
          nextRetryAt: retryAt,
          finishedAt: now,
        },
      });
      await tx.orderEvent.create({
        data: {
          orderId: input.orderId,
          type: "FULFILL_RETRY",
          fromStatus: locked.status,
          toStatus: locked.status,
          actor: input.actor,
          data: { attempt: f.attempt, retryAt: retryAt.toISOString(), reason: msg },
        },
      });
      await tx.outboxJob.upsert({
        where: { idempotencyKey: `retry:${f.id}` },
        update: {},
        create: {
          jobName: "fulfill-retry",
          idempotencyKey: `retry:${f.id}`,
          payload: { orderId: input.orderId, excludeSupplierIds: excluded },
          runAt: retryAt,
        },
      });
      return {
        ok: true,
        status: "RETRYING",
        orderStatus: locked.status,
        fulfillmentId: f.id,
        attemptRef: f.attemptRef,
        errorKind: kind,
      };
    }

    // Final failure atau BALANCE atau retry habis
    await tx.fulfillment.update({
      where: { id: f.id },
      data: {
        status: "FAILED",
        errorKind: kind,
        lastError: msg,
        responsePayload: rawSummary,
        finishedAt: now,
      },
    });

    if (kind === "BALANCE" && f.supplier) {
      await ensureAdminAlert(tx, {
        type: "OUT_OF_BALANCE",
        severity: "CRITICAL",
        entity: "Supplier",
        entityId: f.supplier.id,
        title: `Saldo supplier ${f.supplier.name} habis`,
        message: msg,
      });
      // Cek supplier cadangan aktif yang belum dicoba.
      const backup = await tx.skuSupplier.findFirst({
        where: {
          sku: { orderLines: { some: { id: f.orderLineId } } },
          active: true,
          supplier: { active: true },
          supplierId: { notIn: excluded },
        },
        orderBy: { priority: "asc" },
        select: { supplierId: true },
      });
      if (backup) {
        shouldFallbackSupplier = true;
        return {
          ok: true,
          status: "RETRYING",
          orderStatus: locked.status,
          fulfillmentId: f.id,
          attemptRef: f.attemptRef,
          errorKind: kind,
        };
      }
    }

    // Pesanan sudah ditutup admin (refund / sukses manual) → cukup catat percobaannya.
    if (ALLOWED_TRANSITIONS[locked.status].includes("FAILED")) {
      await ensureAdminAlert(tx, {
        type: "FULFILL_FAILED",
        severity: kind === "BALANCE" ? "CRITICAL" : "WARNING",
        entity: "Order",
        entityId: input.orderId,
        title: "Pengiriman pesanan gagal",
        message: `${kind}: ${msg}`,
      });
      await transitionOrder(tx, input.orderId, "FAILED", input.actor, {
        type: "FULFILL_FAILED",
        data: { attemptRef: f.attemptRef, errorKind: kind, message: msg },
      });
      await maybeAutoRefundFailedOrder(tx, input.orderId, "system:auto-refund", now);
      await enqueueOrderNotificationTx(tx, {
        orderId: input.orderId,
        event: "ORDER_FAILED",
        jobKey: `order:${input.orderId}:failed:${f.id}`,
      });
    }

    return {
      ok: false,
      status: "FAILED",
      orderStatus: "FAILED",
      fulfillmentId: f.id,
      attemptRef: f.attemptRef,
      errorKind: kind,
    };
  });

  if (shouldFallbackSupplier) {
    return fulfillOrder(input.orderId, {
      excludeSupplierIds: excluded,
      actor: `${input.actor}:fallback`,
      now,
    });
  }

  return outcome;
}

export type SupplierCallbackResult =
  | { ok: true; duplicate: boolean; status?: string }
  | { ok: false; httpStatus: 401 | 404; code: "UNKNOWN_SUPPLIER" | "INVALID_SIGNATURE" };

/**
 * Verifikasi callback supplier dari raw body + idempoten via `WebhookEvent`.
 */
export async function processSupplierCallback(
  supplierAdapterCode: string,
  rawBody: Buffer,
  headers: Headers,
): Promise<SupplierCallbackResult> {
  const adapter = getSupplierAdapter(supplierAdapterCode);
  if (!adapter) return { ok: false, httpStatus: 404, code: "UNKNOWN_SUPPLIER" };

  const verified = await adapter.verifyCallback(rawBody, headers);
  if (!verified) return { ok: false, httpStatus: 401, code: "INVALID_SIGNATURE" };

  const source = `supplier:${adapter.code}`;
  const payloadHash = createHash("sha256").update(rawBody).digest("hex");
  let webhookId: string;
  try {
    const created = await db.webhookEvent.create({
      data: { source, eventId: verified.eventId, payloadHash },
      select: { id: true },
    });
    webhookId = created.id;
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    // Kiriman ulang setelah percobaan pertama gagal di tengah jalan → proses lagi.
    const seen = await db.webhookEvent.findUnique({
      where: { source_eventId: { source, eventId: verified.eventId } },
      select: { id: true, processedAt: true },
    });
    if (!seen || seen.processedAt) return { ok: true, duplicate: true };
    webhookId = seen.id;
  }

  // Nomor referensi bisa sama antar supplier: cari hanya di transaksi milik pengirim callback.
  const fromSender = { supplier: { adapter: adapter.code } };
  const include = { orderLine: { select: { orderId: true } } };
  const f =
    (await db.fulfillment.findFirst({
      where: { attemptRef: verified.ref, ...fromSender },
      include,
    })) ??
    (verified.supplierRef
      ? await db.fulfillment.findFirst({
          where: { supplierRef: verified.supplierRef, ...fromSender },
          include,
        })
      : null);

  let resultLabel = "FULFILLMENT_NOT_FOUND";
  if (f) {
    const out = await applyPurchaseOutcome({
      fulfillmentId: f.id,
      orderId: f.orderLine.orderId,
      result: {
        status: verified.status,
        supplierRef: verified.supplierRef,
        serial: verified.serial,
        errorKind: verified.errorKind,
        message: verified.message,
        rawSummary: verified.rawSummary,
      },
      actor: `callback:${adapter.code}`,
    });
    resultLabel = out.status;
    if (f.status === "SUCCESS" && verified.status === "FAILED") {
      // Supplier membatalkan setelah sukses: pesanan tidak diubah otomatis, admin yang memutuskan.
      resultLabel = "REVERSED_AFTER_SUCCESS";
      await db.$transaction((tx) =>
        ensureAdminAlert(tx, {
          type: "SUPPLIER_REVERSED",
          severity: "CRITICAL",
          entity: "Order",
          entityId: f.orderLine.orderId,
          title: "Supplier membatalkan pesanan yang sudah sukses",
          message: `Ref ${f.attemptRef}: ${verified.message ?? "saldo dikembalikan supplier"}`,
        }),
      );
    }
  }

  await db.webhookEvent.updateMany({
    where: { id: webhookId, processedAt: null },
    data: { processedAt: new Date(), result: resultLabel },
  });

  return { ok: true, duplicate: false, status: resultLabel };
}

/**
 * Cek status transaksi supplier `PENDING` lewat `adapter.getStatus(attemptRef)`.
 * Dipanggil bertahap 2, 5, 15, 30 menit sesuai 10 §2.3.
 */
export async function checkFulfillmentById(
  fulfillmentId: string,
  step = 0,
  now = new Date(),
): Promise<{ status: string }> {
  const f = await db.fulfillment.findUnique({
    where: { id: fulfillmentId },
    include: {
      supplier: true,
      orderLine: { select: { orderId: true } },
    },
  });
  if (!f || f.status !== "SENT" || !f.supplier) return { status: "SKIPPED" };
  const adapter = getSupplierAdapter(f.supplier.adapter);
  if (!adapter) return { status: "ADAPTER_UNAVAILABLE" };

  // Supplier tidak bisa dihubungi = belum tahu; jadwal cek berikutnya tetap dibuat.
  const statusRes: PurchaseResult = await adapter
    .getStatus(f.attemptRef, f.supplierRef || undefined)
    .catch(() => ({ status: "PENDING" as const }));
  if (statusRes.status !== "PENDING") {
    const out = await applyPurchaseOutcome({
      fulfillmentId: f.id,
      orderId: f.orderLine.orderId,
      result: statusRes,
      actor: `job:check-fulfillment`,
      now,
    });
    return { status: out.status };
  }

  const nextStep = step + 1;
  if (nextStep < CHECK_STATUS_DELAYS_MS.length) {
    const delayMs = CHECK_STATUS_DELAYS_MS[nextStep]!;
    await db.outboxJob.upsert({
      where: { idempotencyKey: `chk:${f.id}:${nextStep}` },
      update: {},
      create: {
        jobName: "check-fulfillment",
        idempotencyKey: `chk:${f.id}:${nextStep}`,
        payload: { fulfillmentId: f.id, step: nextStep },
        runAt: new Date(now.getTime() + delayMs),
      },
    });
    return { status: `RECHECK_STEP_${nextStep}` };
  }

  await db.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({
      where: { id: f.orderLine.orderId },
      select: { status: true },
    });
    await ensureAdminAlert(tx, {
      type: "FULFILL_TIMEOUT",
      severity: "WARNING",
      entity: "Order",
      entityId: f.orderLine.orderId,
      title: "Pengiriman melebihi batas cek 30 menit",
      message: `Ref ${f.attemptRef} masih PENDING di supplier setelah 30 menit.`,
    });
    await tx.orderEvent.create({
      data: {
        orderId: f.orderLine.orderId,
        type: "FULFILL_TIMEOUT_ALERT",
        fromStatus: order.status,
        toStatus: order.status,
        actor: "job:check-fulfillment",
        data: { attemptRef: f.attemptRef },
      },
    });
  });

  return { status: "TIMEOUT_ALERTED" };
}

/**
 * Sebelum admin memproses ulang: pastikan dulu percobaan yang masih berjalan di supplier.
 * Mengembalikan hasil bila pesanan tidak boleh dibeli lagi (sudah sukses atau masih diproses).
 */
export async function settleInFlight(orderId: string): Promise<FulfillOutcome | null> {
  const f = await db.fulfillment.findFirst({
    where: { orderLine: { orderId }, status: "SENT" },
    orderBy: { attempt: "desc" },
    include: { supplier: true },
  });
  if (!f) return null;
  const adapter = f.supplier ? getSupplierAdapter(f.supplier.adapter) : null;
  if (!adapter) return null;

  const result: PurchaseResult = await adapter
    .getStatus(f.attemptRef, f.supplierRef || undefined)
    .catch(() => ({ status: "PENDING" as const }));
  // Order yang baru dikirim bisa belum tercatat di supplier: jangan dianggap gagal dulu.
  const justSent = Date.now() - (f.startedAt ?? f.createdAt).getTime() < 60_000;
  if (result.status === "FAILED" && !justSent) {
    // Tutup percobaan ini saja; pembelian berikutnya dijalankan pemanggil.
    await db.fulfillment.updateMany({
      where: { id: f.id, status: "SENT" },
      data: {
        status: "FAILED",
        errorKind: result.errorKind ?? "FINAL",
        lastError: result.message ?? "",
        finishedAt: new Date(),
      },
    });
    return null;
  }
  if (result.status === "SUCCESS") {
    return applyPurchaseOutcome({ fulfillmentId: f.id, orderId, result, actor: "cms:check" });
  }
  return { ok: true, status: "ALREADY_PENDING", fulfillmentId: f.id, attemptRef: f.attemptRef };
}

/** Jeda sebelum job pengiriman yang gagal karena gangguan internal dijalankan lagi. */
const FULFILL_RETRY_DELAYS_MS = [15_000, 60_000, 240_000, 540_000];

/**
 * Dispatcher outbox untuk job fulfillment (`fulfill`, `fulfill-retry`, `check-fulfillment`)
 * lalu notifikasi (`notify`), agar antrean notifikasi tidak pernah menunda pengiriman item.
 */
export async function dispatchDueOutboxJobs(
  now = new Date(),
): Promise<{ dispatched: number; errors: number }> {
  const due = await db.outboxJob.findMany({
    where: {
      status: "PENDING",
      runAt: { lte: now },
      jobName: { in: ["fulfill", "fulfill-retry", "check-fulfillment"] },
    },
    orderBy: { runAt: "asc" },
    take: 25,
  });

  let dispatched = 0;
  let errors = 0;

  for (const job of due) {
    const claimed = await db.outboxJob.updateMany({
      where: { id: job.id, status: "PENDING" },
      data: { status: "DISPATCHED", dispatchedAt: now, attempts: { increment: 1 } },
    });
    if (claimed.count === 0) continue;

    try {
      const payload = (job.payload ?? {}) as Record<string, unknown>;
      if (job.jobName === "fulfill" && typeof payload.orderId === "string") {
        await fulfillOrder(payload.orderId, { actor: "job:fulfill", now });
        dispatched += 1;
      } else if (job.jobName === "fulfill-retry" && typeof payload.orderId === "string") {
        const excluded = Array.isArray(payload.excludeSupplierIds)
          ? payload.excludeSupplierIds.filter((v): v is string => typeof v === "string")
          : [];
        await fulfillOrder(payload.orderId, {
          excludeSupplierIds: excluded,
          reuseExcluded: true,
          actor: "job:fulfill-retry",
          now,
        });
        dispatched += 1;
      } else if (job.jobName === "check-fulfillment" && typeof payload.fulfillmentId === "string") {
        const step = typeof payload.step === "number" ? payload.step : 0;
        await checkFulfillmentById(payload.fulfillmentId, step, now);
        dispatched += 1;
      }
    } catch (err) {
      errors += 1;
      // Gangguan sesaat (mis. database penuh) tidak boleh menghentikan pesanan yang sudah dibayar.
      // Mengulang aman: pembelian yang masih berjalan atau sudah sukses tidak dibeli lagi (D-075).
      const delayMs = FULFILL_RETRY_DELAYS_MS[job.attempts];
      await db.outboxJob.update({
        where: { id: job.id },
        data: {
          status: delayMs === undefined ? "FAILED" : "PENDING",
          runAt: delayMs === undefined ? job.runAt : new Date(now.getTime() + delayMs),
          lastError: err instanceof Error ? err.message.slice(0, 200) : "dispatch error",
        },
      });
    }
  }

  // Proses job notifikasi yang jatuh tempo (termasuk yang baru diantrekan oleh fulfillment di atas).
  const pendingNotify = await db.outboxJob.findMany({
    where: { status: "PENDING", runAt: { lte: now }, jobName: "notify" },
    orderBy: { runAt: "asc" },
    take: 50,
  });
  for (const job of pendingNotify) {
    const claimed = await db.outboxJob.updateMany({
      where: { id: job.id, status: "PENDING" },
      data: { status: "DISPATCHED", dispatchedAt: now, attempts: { increment: 1 } },
    });
    if (claimed.count !== 1) continue;
    try {
      const payload = (job.payload ?? {}) as Record<string, unknown>;
      await dispatchNotificationPayload(payload, now);
      dispatched += 1;
    } catch (err) {
      errors += 1;
      await db.outboxJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          lastError: err instanceof Error ? err.message.slice(0, 200) : "dispatch error",
        },
      });
    }
  }

  // Callback API reseller (D-042): gagal → coba lagi dengan backoff 1, 4, 9, 16 menit.
  const pendingCallbacks = await db.outboxJob.findMany({
    where: { status: "PENDING", runAt: { lte: now }, jobName: "reseller-callback" },
    orderBy: { runAt: "asc" },
    take: 25,
  });
  for (const job of pendingCallbacks) {
    const claimed = await db.outboxJob.updateMany({
      where: { id: job.id, status: "PENDING" },
      data: { status: "DISPATCHED", dispatchedAt: now, attempts: { increment: 1 } },
    });
    if (claimed.count !== 1) continue;
    const payload = (job.payload ?? {}) as Record<string, unknown>;
    try {
      if (typeof payload.orderId === "string") await deliverResellerCallback(payload.orderId);
      dispatched += 1;
    } catch (err) {
      errors += 1;
      const attempts = job.attempts + 1;
      const retry = attempts < CALLBACK_MAX_ATTEMPTS;
      await db.outboxJob.update({
        where: { id: job.id },
        data: {
          status: retry ? "PENDING" : "FAILED",
          runAt: retry ? new Date(now.getTime() + attempts * attempts * 60_000) : job.runAt,
          lastError: err instanceof Error ? err.message.slice(0, 200) : "callback error",
        },
      });
    }
  }

  return { dispatched, errors };
}
