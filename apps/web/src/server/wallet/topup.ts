import "server-only";

import { randomBytes } from "node:crypto";

import type { PaymentStatus } from "@/generated/prisma/enums";
import { quoteMethod, type PayMethod } from "@/lib/checkout/totals";

import { formatMoney } from "@/lib/format";

import { ensureAdminAlert } from "../alerts";
import { db, type Tx } from "../db";
import { enqueueWalletNotificationTx } from "../notifications/order-events";
import { getPaymentGateway } from "../payments/registry";
import { getStoreSettings } from "../settings";

import type { PaymentEvent } from "../orders/webhook";

import { postWalletEntry } from "./ledger";

function topupInvoice(now = new Date()): string {
  const y = String(now.getUTCFullYear()).slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `TOP-${y}${m}${d}${randomBytes(4).toString("hex").toUpperCase()}`;
}

export type CreateTopupResult =
  | {
      ok: true;
      id: string;
      invoice: string;
      amount: string;
      fee: string;
      total: string;
      status: PaymentStatus;
      expiresAt: string;
      qrString: string;
      vaNumber: string;
      payCode: string;
      deeplink: string;
      gateway: string;
    }
  | {
      ok: false;
      httpStatus: 400 | 403 | 502;
      code:
        | "EMAIL_NOT_VERIFIED"
        | "AMOUNT_OUT_OF_RANGE"
        | "METHOD_NOT_FOUND"
        | "GATEWAY_UNAVAILABLE"
        | "GATEWAY_ERROR";
    };

/**
 * Buat tagihan isi saldo dompet via PaymentGateway (ACC-05).
 * Memerlukan akun beremail terverifikasi (ACC-01).
 */
export async function createWalletTopup(input: {
  userId: string;
  methodCode: string;
  amount: bigint;
  now?: Date;
}): Promise<CreateTopupResult> {
  const user = await db.user.findUnique({
    where: { id: input.userId },
    select: { id: true, emailVerified: true, phone: true },
  });
  if (!user || !user.emailVerified) {
    return { ok: false, httpStatus: 403, code: "EMAIL_NOT_VERIFIED" };
  }

  const settings = await getStoreSettings();
  if (input.amount < settings.walletTopupMin || input.amount > settings.walletTopupMax) {
    return { ok: false, httpStatus: 400, code: "AMOUNT_OUT_OF_RANGE" };
  }

  const methodRow = await db.paymentMethod.findFirst({
    where: { code: input.methodCode, active: true, group: { not: "BALANCE" } },
  });
  if (!methodRow) return { ok: false, httpStatus: 400, code: "METHOD_NOT_FOUND" };

  const gateway = getPaymentGateway(methodRow.gateway);
  if (!gateway) return { ok: false, httpStatus: 502, code: "GATEWAY_UNAVAILABLE" };

  const pm: PayMethod = {
    code: methodRow.code,
    group: methodRow.group,
    name: { id: methodRow.nameId, en: methodRow.nameEn || methodRow.nameId },
    feeFlat: methodRow.feeFlat,
    feeBp: methodRow.feeBp,
    feePaidBy: methodRow.feePaidBy,
    minAmount: methodRow.minAmount,
    maxAmount: methodRow.maxAmount,
  };
  const quote = quoteMethod(pm, input.amount);
  if (quote.blocked) {
    return { ok: false, httpStatus: 400, code: "AMOUNT_OUT_OF_RANGE" };
  }

  const now = input.now ?? new Date();
  const expiresAt = new Date(now.getTime() + Math.max(1, methodRow.expiryMinutes) * 60_000);
  const invoice = topupInvoice(now);

  const topup = await db.walletTopup.create({
    data: {
      invoice,
      userId: user.id,
      methodId: methodRow.id,
      methodCode: methodRow.code,
      gateway: methodRow.gateway,
      amount: input.amount,
      fee: quote.fee,
      total: quote.total,
      status: "PENDING",
      expiresAt,
    },
  });

  try {
    const charge = await gateway.createCharge({
      orderId: topup.id,
      invoice: topup.invoice,
      amount: topup.total,
      methodCode: methodRow.code,
      methodGroup: methodRow.group as Exclude<typeof methodRow.group, "BALANCE">,
      expiresAt,
      customer: { phone: user.phone || "628000000000" },
    });

    const updated = await db.walletTopup.update({
      where: { id: topup.id },
      data: {
        gatewayRef: charge.gatewayRef,
        qrString: charge.qrString ?? "",
        vaNumber: charge.vaNumber ?? "",
        payCode: charge.payCode ?? "",
        deeplink: charge.deeplink ?? "",
        expiresAt: charge.expiresAt,
      },
    });

    return {
      ok: true,
      id: updated.id,
      invoice: updated.invoice,
      amount: updated.amount.toString(),
      fee: updated.fee.toString(),
      total: updated.total.toString(),
      status: updated.status,
      expiresAt: updated.expiresAt.toISOString(),
      qrString: updated.qrString,
      vaNumber: updated.vaNumber,
      payCode: updated.payCode,
      deeplink: updated.deeplink,
      gateway: updated.gateway,
    };
  } catch {
    await db.walletTopup.update({ where: { id: topup.id }, data: { status: "FAILED" } });
    return { ok: false, httpStatus: 502, code: "GATEWAY_ERROR" };
  }
}

/** Dipanggil di dalam `applyVerifiedPaymentEvent` saat `gatewayRef` merujuk ke `WalletTopup`. */
export async function applyWalletTopupWebhookTx(
  tx: Tx,
  event: PaymentEvent,
): Promise<{ result: string } | null> {
  const topup = await tx.walletTopup.findUnique({
    where: { gatewayRef: event.gatewayRef },
  });
  if (!topup) return null;
  if (topup.status === "PAID") return { result: "IGNORED_TOPUP_PAID" };
  if (topup.status !== "PENDING" && event.status !== "PAID") {
    return { result: `IGNORED_TOPUP_${topup.status}` };
  }

  if (event.status === "PAID") {
    // Uang yang sudah masuk tidak boleh hilang diam-diam (D-075): nominal pas dikreditkan walau
    // tagihannya sudah lewat waktu; nominal berbeda diteruskan ke admin.
    if (event.paidAmount !== topup.total) {
      await ensureAdminAlert(tx, {
        type: "TOPUP_MISMATCH",
        severity: "CRITICAL",
        entity: "WalletTopup",
        entityId: topup.id,
        title: `Jumlah isi saldo tidak cocok: ${topup.invoice}`,
        message: `Tagihan ${formatMoney(topup.total, "id")}, diterima ${event.paidAmount === null ? "belum diketahui" : formatMoney(event.paidAmount, "id")}. Saldo belum ditambahkan.`,
      });
      return { result: "TOPUP_AMOUNT_MISMATCH" };
    }
    // Compare-and-set: webhook dan rekonsiliasi bisa datang bersamaan.
    const claimed = await tx.walletTopup.updateMany({
      where: { id: topup.id, status: { not: "PAID" } },
      data: { status: "PAID", paidAt: event.paidAt },
    });
    if (claimed.count !== 1) return { result: "IGNORED_TOPUP_PAID" };
    const posted = await postWalletEntry(tx, {
      userId: topup.userId,
      type: "TOPUP",
      amount: topup.amount,
      refType: "WALLET_TOPUP",
      refId: topup.id,
      note: topup.invoice,
    });
    if (!posted.duplicate) {
      await enqueueWalletNotificationTx(tx, {
        userId: topup.userId,
        jobKey: `wallet:topup:${topup.id}`,
        status: "TOPUP",
        amount: topup.amount,
        balanceAfter: posted.balanceAfter,
      });
    }
    return { result: "TOPUP_PAID" };
  }

  if (event.status === "EXPIRED") {
    await tx.walletTopup.update({ where: { id: topup.id }, data: { status: "EXPIRED" } });
    return { result: "TOPUP_EXPIRED" };
  }

  await tx.walletTopup.update({ where: { id: topup.id }, data: { status: "FAILED" } });
  return { result: "TOPUP_FAILED" };
}

export async function listUserTopups(userId: string, take = 10) {
  return db.walletTopup.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }],
    take,
  });
}
