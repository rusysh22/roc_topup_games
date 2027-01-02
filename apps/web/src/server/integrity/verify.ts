import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { ensureAdminAlert } from "../alerts";
import { db } from "../db";
import { dbTable } from "../db-table";

import { chainHash, GENESIS, loadSealedRows, rowHash, sealNewRows, type SealSource } from "./seal";

/** Jenis temuan; labelnya di `i18n/codes.ts` (`integrityIssue`). */
export type IntegrityIssueKind =
  | "ROW_CHANGED"
  | "ROW_DELETED"
  | "CHAIN_BROKEN"
  | "CHAIN_CUT"
  | "STATUS_MISMATCH"
  | "PAID_WITHOUT_PAYMENT"
  | "WALLET_MISMATCH"
  | "POINTS_MISMATCH";

export type IntegrityIssue = { kind: IntegrityIssueKind; source: string; rowId: string };

const BATCH = 500;
const MAX_ISSUES = 200;

/**
 * Periksa seluruh segel dan kecocokan angka, lalu simpan hasilnya (append-only).
 * Tidak memperbaiki apa pun: perbedaan adalah bukti dan harus diselidiki orang.
 */
export async function runIntegrityCheck(actor: string) {
  const startedAt = new Date();
  const head = await sealNewRows({ full: true, budgetMs: 60_000 });

  const issues: IntegrityIssue[] = [];
  let issueCount = 0;
  let scanned = 0;
  const report = (kind: IntegrityIssueKind, source: string, rowId: string) => {
    issueCount += 1;
    if (issues.length < MAX_ISSUES) issues.push({ kind, source, rowId });
  };

  // 1. Rantai segel + isi tiap baris.
  let prev = GENESIS;
  let cursor = 0;
  for (;;) {
    const seals = await db.integritySeal.findMany({
      where: { seq: { gt: cursor, lte: head.headSeq } },
      orderBy: { seq: "asc" },
      take: BATCH,
    });
    if (seals.length === 0) break;
    cursor = seals[seals.length - 1]!.seq;
    scanned += seals.length;

    const bySource = new Map<SealSource, string[]>();
    for (const s of seals) {
      const source = s.source as SealSource;
      bySource.set(source, [...(bySource.get(source) ?? []), s.rowId]);
    }
    const current = new Map<string, string>();
    for (const [source, ids] of bySource) {
      for (const row of await loadSealedRows(source, ids)) {
        current.set(`${source}:${row.id}`, rowHash(source, row));
      }
    }
    for (const s of seals) {
      if (s.prevHash !== prev || s.hash !== chainHash(s.prevHash, s.source, s.rowId, s.rowHash)) {
        report("CHAIN_BROKEN", s.source, s.rowId);
      }
      prev = s.hash;
      const now = current.get(`${s.source}:${s.rowId}`);
      if (now === undefined) report("ROW_DELETED", s.source, s.rowId);
      else if (now !== s.rowHash) report("ROW_CHANGED", s.source, s.rowId);
    }
  }

  // 2. Jangkar: kepala rantai yang dicatat pemeriksaan sebelumnya harus masih ada.
  const anchors = await db.integrityCheck.findMany({
    where: { headSeq: { gt: 0 } },
    orderBy: { finishedAt: "desc" },
    take: 60,
    select: { id: true, headSeq: true, headHash: true },
  });
  const kept = new Map(
    (
      await db.integritySeal.findMany({
        where: { seq: { in: anchors.map((a) => a.headSeq) } },
        select: { seq: true, hash: true },
      })
    ).map((s) => [s.seq, s.hash]),
  );
  for (const a of anchors) {
    if (kept.get(a.headSeq) !== a.headHash) report("CHAIN_CUT", "IntegrityCheck", a.id);
  }

  // 3. Angka yang bisa berubah harus cocok dengan jejaknya.
  const order = dbTable("Order");
  const event = dbTable("OrderEvent");
  // Jeda 60 detik: dua transaksi bersamaan bisa mencatat waktu mulai yang terbalik.
  const status = await db.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT o."id" FROM ${order} o
    JOIN (SELECT "orderId", MAX("createdAt") AS last FROM ${event} GROUP BY "orderId") m
      ON m."orderId" = o."id"
    WHERE NOT EXISTS (
      SELECT 1 FROM ${event} e
      WHERE e."orderId" = o."id" AND e."toStatus" = o."status"
        AND e."createdAt" >= m.last - interval '60 seconds'
    ) LIMIT ${MAX_ISSUES}`);
  for (const r of status) report("STATUS_MISMATCH", "Order", r.id);

  const unpaid = await db.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT o."id" FROM ${order} o
    WHERE o."status" IN ('PAID', 'PROCESSING', 'MANUAL_QUEUE', 'SUCCESS', 'REFUNDED')
      AND NOT EXISTS (
        SELECT 1 FROM ${dbTable("Payment")} p
        WHERE p."orderId" = o."id" AND p."status" = 'PAID'
      ) LIMIT ${MAX_ISSUES}`);
  for (const r of unpaid) report("PAID_WITHOUT_PAYMENT", "Order", r.id);

  const wallet = await db.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT COALESCE(a."userId", e."userId") AS id
    FROM ${dbTable("WalletAccount")} a
    FULL JOIN (
      SELECT "userId", SUM("amount") AS total FROM ${dbTable("WalletEntry")} GROUP BY "userId"
    ) e ON e."userId" = a."userId"
    WHERE COALESCE(a."balance", 0) <> COALESCE(e.total, 0) LIMIT ${MAX_ISSUES}`);
  for (const r of wallet) report("WALLET_MISMATCH", "User", r.id);

  const points = await db.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT u."id" FROM ${dbTable("User")} u
    LEFT JOIN (
      SELECT "userId", SUM("points") AS total FROM ${dbTable("PointEntry")} GROUP BY "userId"
    ) e ON e."userId" = u."id"
    WHERE u."pointBalance" <> COALESCE(e.total, 0) LIMIT ${MAX_ISSUES}`);
  for (const r of points) report("POINTS_MISMATCH", "User", r.id);

  const ok = issueCount === 0;
  const check = await db.integrityCheck.create({
    data: {
      ok,
      scanned,
      issueCount,
      issues: issues as unknown as Prisma.InputJsonValue,
      headSeq: head.headSeq,
      headHash: head.headHash,
      actor,
      startedAt,
      finishedAt: new Date(),
    },
  });
  if (!ok) {
    await ensureAdminAlert(db, {
      type: "INTEGRITY_BROKEN",
      severity: "CRITICAL",
      entity: "Integrity",
      entityId: "data",
      title: "Data keuangan tidak cocok dengan segelnya",
      message: `${issueCount} perbedaan ditemukan. Buka Keamanan › Keutuhan data.`,
    });
  }
  return check;
}
