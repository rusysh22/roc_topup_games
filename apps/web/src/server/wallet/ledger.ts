import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { WalletAdjustStatus, WalletEntryType } from "@/generated/prisma/enums";

import { writeAudit, type Actor } from "../audit";
import { NotFoundError } from "../catalog/common";
import { db, type Tx } from "../db";
import { enqueueWalletNotificationTx } from "../notifications/order-events";
import { assertCan } from "../policy";

export class InsufficientBalanceError extends Error {
  readonly code = "INSUFFICIENT_BALANCE";
  constructor(
    readonly available: bigint,
    readonly required: bigint,
  ) {
    super(`Saldo tidak cukup: tersedia ${available}, butuh ${required}`);
  }
}

export class InvalidWalletAmountError extends Error {
  readonly code = "INVALID_WALLET_AMOUNT";
}

export class SelfApprovalError extends Error {
  readonly code = "SELF_APPROVAL_FORBIDDEN";
}

function safeSchema(): string {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  return schema;
}

/**
 * Post entri ledger dompet secara atomik dengan row lock `FOR UPDATE` pada `WalletAccount`.
 * Idempoten berdasarkan `(userId, refType, refId, type)`.
 */
export async function postWalletEntry(
  tx: Tx,
  input: {
    userId: string;
    type: WalletEntryType;
    amount: bigint;
    refType: string;
    refId: string;
    note?: string;
  },
): Promise<{
  duplicate: boolean;
  balanceAfter: bigint;
  entryId: string;
}> {
  if (input.amount === 0n) throw new InvalidWalletAmountError("Nominal mutasi tidak boleh 0");

  const existing = await tx.walletEntry.findUnique({
    where: {
      userId_refType_refId_type: {
        userId: input.userId,
        refType: input.refType,
        refId: input.refId,
        type: input.type,
      },
    },
    select: { id: true, balanceAfter: true },
  });
  if (existing) {
    return { duplicate: true, balanceAfter: existing.balanceAfter, entryId: existing.id };
  }

  const schema = safeSchema();
  const acctTable = Prisma.raw(`"${schema}"."WalletAccount"`);
  await tx.$executeRaw(
    Prisma.sql`INSERT INTO ${acctTable} ("userId", "balance", "version", "updatedAt") VALUES (${input.userId}, 0, 0, NOW()) ON CONFLICT ("userId") DO NOTHING`,
  );
  const locked = await tx.$queryRaw<{ balance: bigint; version: number }[]>(
    Prisma.sql`SELECT "balance", "version" FROM ${acctTable} WHERE "userId" = ${input.userId} FOR UPDATE`,
  );
  const current = locked[0];
  if (!current) throw new Error("Gagal mengunci WalletAccount");

  const currentBal = BigInt(current.balance);
  const nextBal = currentBal + input.amount;
  if (nextBal < 0n) {
    throw new InsufficientBalanceError(currentBal, -input.amount);
  }

  const entry = await tx.walletEntry.create({
    data: {
      userId: input.userId,
      type: input.type,
      amount: input.amount,
      balanceAfter: nextBal,
      refType: input.refType,
      refId: input.refId,
      note: (input.note ?? "").trim().slice(0, 300),
    },
    select: { id: true },
  });

  await tx.walletAccount.update({
    where: { userId: input.userId },
    data: { balance: nextBal, version: current.version + 1 },
  });

  return { duplicate: false, balanceAfter: nextBal, entryId: entry.id };
}

export async function getWalletBalance(userId: string): Promise<bigint> {
  const row = await db.walletAccount.findUnique({
    where: { userId },
    select: { balance: true },
  });
  return row?.balance ?? 0n;
}

export async function listWalletEntries(
  userId: string,
  opts: { type?: WalletEntryType; take?: number } = {},
) {
  return db.walletEntry.findMany({
    where: {
      userId,
      ...(opts.type && { type: opts.type }),
    },
    orderBy: [{ createdAt: "desc" }],
    take: Math.min(200, Math.max(1, opts.take ?? 50)),
  });
}

export async function requestWalletAdjustment(
  actor: Actor,
  input: { userId: string; amount: bigint; reason: string },
): Promise<{ id: string }> {
  assertCan(actor.role, "wallet.adjust.request");
  const reason = input.reason.trim();
  if (!reason) throw new InvalidWalletAmountError("Alasan wajib diisi");
  if (input.amount === 0n) throw new InvalidWalletAmountError("Nominal penyesuaian tidak boleh 0");

  return db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: input.userId }, select: { id: true } });
    if (!user) throw new NotFoundError();

    const row = await tx.walletAdjustRequest.create({
      data: {
        userId: input.userId,
        amount: input.amount,
        reason: reason.slice(0, 500),
        status: "PENDING",
        requestedById: actor.id,
      },
      select: { id: true },
    });

    await writeAudit(tx, actor, {
      action: "wallet_adjust_request",
      entity: "WalletAdjustRequest",
      entityId: row.id,
      after: { userId: input.userId, amount: input.amount.toString(), reason },
      reason,
    });
    return { id: row.id };
  });
}

export async function reviewWalletAdjustment(
  actor: Actor,
  requestId: string,
  input: { decision: "APPROVED" | "REJECTED"; reviewNote?: string },
  now = new Date(),
): Promise<{ status: WalletAdjustStatus; balanceAfter?: bigint }> {
  assertCan(actor.role, "wallet.adjust.approve");
  const note = (input.reviewNote ?? "").trim().slice(0, 500);
  const schema = safeSchema();
  const reqTable = Prisma.raw(`"${schema}"."WalletAdjustRequest"`);

  return db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string; status: WalletAdjustStatus }[]>(
      Prisma.sql`SELECT "id", "status" FROM ${reqTable} WHERE "id" = ${requestId} FOR UPDATE`,
    );
    if (!locked[0]) throw new NotFoundError();
    if (locked[0].status !== "PENDING") {
      return { status: locked[0].status };
    }

    const req = await tx.walletAdjustRequest.findUniqueOrThrow({
      where: { id: requestId },
    });

    if (req.requestedById === actor.id) {
      const otherOwners = await tx.cmsUser.count({
        where: { role: "OWNER", active: true, id: { not: actor.id } },
      });
      if (otherOwners > 0) throw new SelfApprovalError("Pemohon tidak boleh menyetujui sendiri");
    }

    let balanceAfter: bigint | undefined;
    if (input.decision === "APPROVED") {
      const posted = await postWalletEntry(tx, {
        userId: req.userId,
        type: "ADJUST",
        amount: req.amount,
        refType: "ADJUST_REQ",
        refId: req.id,
        note: req.reason,
      });
      balanceAfter = posted.balanceAfter;
      if (!posted.duplicate) {
        await enqueueWalletNotificationTx(tx, {
          userId: req.userId,
          jobKey: `wallet:adjust:${req.id}`,
          status: "ADJUST",
          amount: req.amount,
          balanceAfter: posted.balanceAfter,
        });
      }
    }

    const updated = await tx.walletAdjustRequest.update({
      where: { id: req.id },
      data: {
        status: input.decision,
        reviewedById: actor.id,
        reviewNote: note,
        reviewedAt: now,
      },
    });

    await writeAudit(tx, actor, {
      action: input.decision === "APPROVED" ? "wallet_adjust_approve" : "wallet_adjust_reject",
      entity: "WalletAdjustRequest",
      entityId: req.id,
      before: req,
      after: updated,
      reason: note || req.reason,
    });

    return { status: updated.status, balanceAfter };
  });
}
