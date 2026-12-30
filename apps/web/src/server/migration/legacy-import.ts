import "server-only";

import { randomUUID } from "node:crypto";

import { sumLegacy, type LegacyUserRow } from "@/lib/migration/legacy-csv";

import { TIERS } from "../catalog/pricing";
import { db } from "../db";
import { postPointEntry } from "../points/ledger";
import { getStoreSettings } from "../settings";
import { postWalletEntry } from "../wallet/ledger";

/**
 * Migrasi pengguna, saldo & poin dari situs lama (paket 360X, Batch 13).
 *
 * - Idempoten: saldo & poin diposting ke ledger append-only dengan `refType = LEGACY_MIGRATION`,
 *   `refId = legacy_id` (unik per pengguna & tipe) → menjalankan ulang tidak menggandakan.
 * - Pengguna dicocokkan lewat email; yang belum ada dibuat dengan email terverifikasi (sudah
 *   terdaftar di situs lama). Kata sandi lama ikut bila CSV memuat `password_hash` (D-051);
 *   tanpa itu masuk lewat OTP email atau lupa kata sandi. Akun yang sudah ada di sistem baru
 *   (bukan hasil migrasi) tidak pernah diberi kata sandi lama.
 * - Tier hanya dinaikkan, tidak pernah diturunkan.
 * - Dry-run (default di CLI) tidak menulis apa pun.
 */
export const LEGACY_REF = "LEGACY_MIGRATION";
const LEGACY_USER_PREFIX = "legacy_";

export type LegacyRowResult = {
  line: number;
  legacyId: string;
  email: string;
  user: "created" | "existing" | "would-create" | "would-use-existing";
  balance: "credited" | "already" | "none" | "would-credit";
  points: "credited" | "already" | "none" | "would-credit";
};

export type LegacyReconciliation = {
  csv: { users: number; balance: bigint; points: number };
  ledger: { users: number; balance: bigint; points: number };
  matches: boolean;
};

export async function importLegacyUsers(
  rows: readonly LegacyUserRow[],
  options: { apply: boolean; now?: Date },
): Promise<{ results: LegacyRowResult[]; reconciliation: LegacyReconciliation | null }> {
  const now = options.now ?? new Date();
  const settings = await getStoreSettings();
  const pointsExpiry = new Date(now);
  pointsExpiry.setMonth(pointsExpiry.getMonth() + settings.pointsExpireMonths);

  const results: LegacyRowResult[] = [];

  for (const row of rows) {
    if (!options.apply) {
      const existing = await db.user.findUnique({
        where: { email: row.email },
        select: { id: true },
      });
      const done = existing
        ? await db.walletEntry.count({ where: { userId: existing.id, refType: LEGACY_REF } })
        : 0;
      results.push({
        line: row.line,
        legacyId: row.legacyId,
        email: row.email,
        user: existing ? "would-use-existing" : "would-create",
        balance: row.balance === 0n ? "none" : done > 0 ? "already" : "would-credit",
        points: row.points === 0 ? "none" : "would-credit",
      });
      continue;
    }

    // Satu transaksi per pengguna: gagal di satu baris tidak membatalkan baris lain.
    const result = await db.$transaction(async (tx) => {
      let user = await tx.user.findUnique({
        where: { email: row.email },
        select: { id: true, tier: true, phone: true },
      });
      let created = false;
      if (!user) {
        user = await tx.user.create({
          data: {
            id: `${LEGACY_USER_PREFIX}${randomUUID()}`,
            email: row.email,
            name: row.name,
            emailVerified: true,
            phone: row.phone,
            tier: row.tier,
            internal: row.internal ?? false,
            ...(row.createdAt && { createdAt: row.createdAt }),
          },
          select: { id: true, tier: true, phone: true },
        });
        created = true;
      } else {
        const data: { tier?: LegacyUserRow["tier"]; phone?: string; internal?: true } = {};
        if (row.internal) data.internal = true;
        if (TIERS.indexOf(row.tier) > TIERS.indexOf(user.tier)) data.tier = row.tier;
        if (!user.phone && row.phone) data.phone = row.phone;
        if (Object.keys(data).length > 0) await tx.user.update({ where: { id: user.id }, data });
      }

      if (row.passwordHash && user.id.startsWith(LEGACY_USER_PREFIX)) {
        const credential = await tx.account.findFirst({
          where: { userId: user.id, providerId: "credential" },
          select: { id: true },
        });
        if (!credential) {
          await tx.account.create({
            data: {
              id: randomUUID(),
              accountId: user.id,
              providerId: "credential",
              userId: user.id,
              password: row.passwordHash,
            },
          });
        }
      }

      let balance: LegacyRowResult["balance"] = "none";
      if (row.balance > 0n) {
        const posted = await postWalletEntry(tx, {
          userId: user.id,
          type: "ADJUST",
          amount: row.balance,
          refType: LEGACY_REF,
          refId: row.legacyId,
          note: "Migrasi saldo dari situs lama",
        });
        balance = posted.duplicate ? "already" : "credited";
      }

      let points: LegacyRowResult["points"] = "none";
      if (row.points > 0) {
        const posted = await postPointEntry(tx, {
          userId: user.id,
          type: "ADJUST",
          points: row.points,
          expiresAt: pointsExpiry,
          refType: LEGACY_REF,
          refId: row.legacyId,
          note: "Migrasi poin dari situs lama",
          now,
        });
        points = posted.duplicate ? "already" : "credited";
      }

      return { created, balance, points };
    });

    results.push({
      line: row.line,
      legacyId: row.legacyId,
      email: row.email,
      user: result.created ? "created" : "existing",
      balance: result.balance,
      points: result.points,
    });
  }

  return {
    results,
    reconciliation: options.apply ? await reconcileLegacy(rows) : null,
  };
}

/** Bandingkan total CSV dengan total yang benar-benar tercatat di ledger (refType LEGACY). */
export async function reconcileLegacy(
  rows: readonly LegacyUserRow[],
): Promise<LegacyReconciliation> {
  const csv = sumLegacy(rows);
  const ids = rows.map((r) => r.legacyId);
  const [wallet, points, users] = await Promise.all([
    db.walletEntry.aggregate({
      where: { refType: LEGACY_REF, refId: { in: ids } },
      _sum: { amount: true },
    }),
    db.pointEntry.aggregate({
      where: { refType: LEGACY_REF, refId: { in: ids } },
      _sum: { points: true },
    }),
    db.user.count({ where: { email: { in: rows.map((r) => r.email) } } }),
  ]);
  const ledger = {
    users,
    balance: wallet._sum.amount ?? 0n,
    points: points._sum.points ?? 0,
  };
  return {
    csv,
    ledger,
    matches:
      ledger.users === csv.users && ledger.balance === csv.balance && ledger.points === csv.points,
  };
}
