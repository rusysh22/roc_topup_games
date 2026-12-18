import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import type { Actor } from "./audit";
import { listResult, paging, searchTerm, type ListQuery } from "./catalog/common";
import { db } from "./db";
import { assertCan, can } from "./policy";

/** Daftar log audit (Pengaturan › Log audit) — hanya baca. */
export async function listAudit(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "audit.view");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const entity = query.filters?.entity;
  const where: Prisma.AuditLogWhereInput = {
    ...(q && {
      OR: [
        { actorName: { contains: q, mode: "insensitive" } },
        { entityId: { contains: q } },
        { action: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(entity && { entity }),
  };
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    db.auditLog.count({ where }),
  ]);
  return listResult(rows, total, page);
}

/**
 * Riwayat satu record untuk chatter FormPage. Pengguna yang boleh mengelola record itu
 * boleh melihat riwayatnya (bukan seluruh log audit).
 */
export async function recordHistory(actor: Actor, entity: string, entityId: string) {
  const permission =
    entity === "Banner"
      ? "promos.manage"
      : entity === "PaymentMethod"
        ? "suppliers.manage"
        : entity === "CmsUser"
          ? "cms.users.manage"
          : "catalog.manage";
  if (!can(actor.role, permission) && !can(actor.role, "audit.view")) return [];
  return db.auditLog.findMany({
    where: { entity, entityId },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
}
