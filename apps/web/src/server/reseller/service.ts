import "server-only";

import { randomBytes } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import type { PriceTier, ResellerAppStatus } from "@/generated/prisma/enums";
import { quoteMethod, type PayMethod } from "@/lib/checkout/totals";
import { formatMoney } from "@/lib/format";

import { ensureAdminAlert } from "../alerts";
import { writeAudit, type Actor } from "../audit";
import { NotFoundError } from "../catalog/common";
import { db, type Tx } from "../db";
import type { PaymentEvent } from "../orders/webhook";
import { getPaymentGateway } from "../payments/registry";
import { assertCan } from "../policy";
import { getStoreSettings } from "../settings";
import { InsufficientBalanceError, postWalletEntry } from "../wallet/ledger";

function resellerInvoice(now = new Date()): string {
  const y = String(now.getUTCFullYear()).slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `RSL-${y}${m}${d}${randomBytes(4).toString("hex").toUpperCase()}`;
}

export type ApplyResellerResult =
  | {
      ok: true;
      id: string;
      status: ResellerAppStatus;
      upgraded: boolean;
      invoice?: string | null;
      total?: string;
      qrString?: string;
      vaNumber?: string;
      payCode?: string;
      deeplink?: string;
      gateway?: string | null;
    }
  | {
      ok: false;
      httpStatus: 400 | 403 | 409 | 502;
      code:
        | "EMAIL_NOT_VERIFIED"
        | "ALREADY_RESELLER"
        | "PENDING_APPLICATION"
        | "METHOD_NOT_FOUND"
        | "INSUFFICIENT_BALANCE"
        | "GATEWAY_UNAVAILABLE"
        | "GATEWAY_ERROR";
    };

class PendingApplicationError extends Error {}
class AlreadyResellerError extends Error {}

/**
 * Buat pengajuan dengan baris `User` terkunci: dua klik bersamaan tidak boleh membuat dua
 * pengajuan atau memotong biaya dua kali (D-075).
 */
async function createApplicationTx(tx: Tx, data: Prisma.ResellerApplicationUncheckedCreateInput) {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  const rows = await tx.$queryRaw<{ tier: PriceTier }[]>(
    Prisma.sql`SELECT "tier" FROM ${Prisma.raw(`"${schema}"."User"`)} WHERE "id" = ${data.userId} FOR UPDATE`,
  );
  if (rows[0]?.tier === "RESELLER") throw new AlreadyResellerError();
  const open = await tx.resellerApplication.findFirst({
    where: { userId: data.userId, status: { in: ["PENDING", "AWAITING_PAYMENT"] } },
    select: { id: true },
  });
  if (open) throw new PendingApplicationError();
  return tx.resellerApplication.create({ data });
}

export async function applyForReseller(
  input: Parameters<typeof submitApplication>[0],
): Promise<ApplyResellerResult> {
  try {
    return await submitApplication(input);
  } catch (err) {
    if (err instanceof AlreadyResellerError) {
      return { ok: false, httpStatus: 409, code: "ALREADY_RESELLER" };
    }
    if (err instanceof PendingApplicationError) {
      return { ok: false, httpStatus: 409, code: "PENDING_APPLICATION" };
    }
    throw err;
  }
}

/**
 * Ajukan upgrade akun ke tier Reseller (PRD §6.7 RSL-01).
 * Mode FEE: bayar via saldo (instan) atau gateway (menunggu webhook). Mode MANUAL: tunggu persetujuan CMS.
 */
async function submitApplication(input: {
  userId: string;
  methodCode?: string;
  note?: string;
  now?: Date;
}): Promise<ApplyResellerResult> {
  const user = await db.user.findUnique({
    where: { id: input.userId },
    select: { id: true, emailVerified: true, tier: true, phone: true },
  });
  if (!user || !user.emailVerified) {
    return { ok: false, httpStatus: 403, code: "EMAIL_NOT_VERIFIED" };
  }
  if (user.tier === "RESELLER") {
    return { ok: false, httpStatus: 409, code: "ALREADY_RESELLER" };
  }

  const open = await db.resellerApplication.findFirst({
    where: { userId: user.id, status: { in: ["PENDING", "AWAITING_PAYMENT"] } },
  });
  if (open) {
    return { ok: false, httpStatus: 409, code: "PENDING_APPLICATION" };
  }

  const settings = await getStoreSettings();
  const note = (input.note ?? "").trim().slice(0, 400);
  const now = input.now ?? new Date();

  if (settings.resellerMode === "MANUAL" || settings.resellerActivationFee <= 0n) {
    const app = await db.$transaction((tx) =>
      createApplicationTx(tx, {
        userId: user.id,
        mode: "MANUAL",
        feeAmount: 0n,
        status: "PENDING",
        note,
      }),
    );
    return { ok: true, id: app.id, status: app.status, upgraded: false };
  }

  // Mode FEE
  const fee = settings.resellerActivationFee;
  const methodCode = input.methodCode ?? "BALANCE";

  if (methodCode === "BALANCE") {
    try {
      const created = await db.$transaction(async (tx) => {
        const app = await createApplicationTx(tx, {
          userId: user.id,
          mode: "FEE",
          feeAmount: fee,
          status: "APPROVED",
          note,
          reviewedAt: now,
        });
        await postWalletEntry(tx, {
          userId: user.id,
          type: "PURCHASE",
          amount: -fee,
          refType: "RESELLER_APP",
          refId: app.id,
          note: "Biaya aktivasi Reseller",
        });
        await tx.user.update({ where: { id: user.id }, data: { tier: "RESELLER" } });
        return app;
      });
      return { ok: true, id: created.id, status: "APPROVED", upgraded: true };
    } catch (err) {
      if (err instanceof InsufficientBalanceError) {
        return { ok: false, httpStatus: 409, code: "INSUFFICIENT_BALANCE" };
      }
      throw err;
    }
  }

  const methodRow = await db.paymentMethod.findFirst({
    where: { code: methodCode, active: true, group: { not: "BALANCE" } },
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
  const quote = quoteMethod(pm, fee);
  if (quote.blocked) {
    return { ok: false, httpStatus: 400, code: "METHOD_NOT_FOUND" };
  }

  const invoice = resellerInvoice(now);
  const expiresAt = new Date(now.getTime() + Math.max(1, methodRow.expiryMinutes) * 60_000);
  const app = await db.$transaction((tx) =>
    createApplicationTx(tx, {
      userId: user.id,
      mode: "FEE",
      feeAmount: quote.total,
      status: "AWAITING_PAYMENT",
      note,
      invoice,
      gateway: methodRow.gateway,
      expiresAt,
    }),
  );

  try {
    const charge = await gateway.createCharge({
      orderId: app.id,
      invoice,
      amount: quote.total,
      methodCode: methodRow.code,
      methodGroup: methodRow.group as Exclude<typeof methodRow.group, "BALANCE">,
      expiresAt,
      customer: { phone: user.phone || "628000000000" },
    });

    const updated = await db.resellerApplication.update({
      where: { id: app.id },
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
      status: updated.status,
      upgraded: false,
      invoice: updated.invoice,
      total: updated.feeAmount.toString(),
      qrString: updated.qrString,
      vaNumber: updated.vaNumber,
      payCode: updated.payCode,
      deeplink: updated.deeplink,
      gateway: updated.gateway,
    };
  } catch {
    await db.resellerApplication.update({ where: { id: app.id }, data: { status: "REJECTED" } });
    return { ok: false, httpStatus: 502, code: "GATEWAY_ERROR" };
  }
}

export async function applyResellerWebhookTx(
  tx: Tx,
  event: PaymentEvent,
  now = new Date(),
): Promise<{ result: string } | null> {
  const app = await tx.resellerApplication.findUnique({
    where: { gatewayRef: event.gatewayRef },
  });
  if (!app) return null;
  if (app.status === "APPROVED") return { result: "IGNORED_RESELLER_APPROVED" };
  if (app.status !== "AWAITING_PAYMENT" && event.status !== "PAID") {
    return { result: `IGNORED_RESELLER_${app.status}` };
  }

  if (event.status === "PAID") {
    // Nominal beda, atau dibayar setelah tagihan ditutup → admin yang memutuskan (D-075).
    const late = app.status !== "AWAITING_PAYMENT";
    if (late || event.paidAmount !== app.feeAmount) {
      const paid =
        event.paidAmount === null ? "belum diketahui" : formatMoney(event.paidAmount, "id");
      await ensureAdminAlert(tx, {
        type: "RESELLER_FEE_REVIEW",
        severity: "CRITICAL",
        entity: "ResellerApplication",
        entityId: app.id,
        title: `Biaya reseller perlu dicek: ${app.invoice ?? app.id}`,
        message: late
          ? `${paid} diterima setelah tagihan ditutup. Aktifkan reseller atau kembalikan dana.`
          : `Tagihan ${formatMoney(app.feeAmount, "id")}, diterima ${paid}.`,
      });
      return { result: late ? "RESELLER_LATE_PAYMENT" : "RESELLER_AMOUNT_MISMATCH" };
    }
    await tx.resellerApplication.update({
      where: { id: app.id },
      data: { status: "APPROVED", reviewedAt: now },
    });
    await tx.user.update({ where: { id: app.userId }, data: { tier: "RESELLER" } });
    return { result: "RESELLER_APPROVED" };
  }

  await tx.resellerApplication.update({ where: { id: app.id }, data: { status: "REJECTED" } });
  return { result: "RESELLER_REJECTED" };
}

export async function reviewResellerApplication(
  actor: Actor,
  appId: string,
  input: { decision: "APPROVED" | "REJECTED"; reviewNote?: string },
  now = new Date(),
): Promise<{ status: ResellerAppStatus }> {
  assertCan(actor.role, "catalog.manage");
  const reviewNote = (input.reviewNote ?? "").trim().slice(0, 400);

  return db.$transaction(async (tx) => {
    const app = await tx.resellerApplication.findUnique({ where: { id: appId } });
    if (!app) throw new NotFoundError();
    if (app.status !== "PENDING") return { status: app.status };

    const updated = await tx.resellerApplication.update({
      where: { id: app.id },
      data: {
        status: input.decision,
        reviewedById: actor.id,
        reviewNote,
        reviewedAt: now,
      },
    });
    if (input.decision === "APPROVED") {
      await tx.user.update({ where: { id: app.userId }, data: { tier: "RESELLER" } });
    }
    await writeAudit(tx, actor, {
      action: input.decision === "APPROVED" ? "reseller_approve" : "reseller_reject",
      entity: "ResellerApplication",
      entityId: app.id,
      before: app,
      after: updated,
      reason: reviewNote,
    });
    return { status: updated.status };
  });
}
