import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { CmsRole } from "@/generated/prisma/enums";
import { sealAuditData } from "@/lib/audit-data";

import type { Tx } from "./db";

/** Pelaku aksi CMS (Batch 02: sesi dev; Batch 04: Better Auth + 2FA). */
export type Actor = {
  id: string;
  name: string;
  role: CmsRole;
  ip?: string;
};

/** BigInt tidak bisa disimpan di JSON → ubah ke string agar audit tetap tepat. */
export function toAuditJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(
    JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? v.toString() : v)),
  ) as Prisma.InputJsonValue;
}

/** Jadikan JSON dulu (tanggal & bigint → teks), baru enkripsi nomor HP di dalamnya. */
function sealedJson(value: unknown): Prisma.InputJsonValue | undefined {
  return sealAuditData(toAuditJson(value)) as Prisma.InputJsonValue | undefined;
}

/**
 * Tulis satu baris audit DI DALAM transaksi yang sama dengan perubahannya, sehingga
 * perubahan tanpa audit tidak mungkin ter-commit. Tabel append-only (trigger DB).
 */
export async function writeAudit(
  tx: Tx,
  actor: Actor,
  entry: {
    action: string;
    entity: string;
    entityId: string;
    before?: unknown;
    after?: unknown;
    reason?: string;
  },
): Promise<void> {
  await tx.auditLog.create({
    data: {
      actorId: actor.id,
      actorName: actor.name,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      before: sealedJson(entry.before),
      after: sealedJson(entry.after),
      reason: entry.reason ?? "",
      ip: actor.ip ?? "",
    },
  });
}
