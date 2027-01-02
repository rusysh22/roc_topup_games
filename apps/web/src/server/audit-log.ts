import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { openAuditData } from "@/lib/audit-data";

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
  const action = query.filters?.action;
  const fromStr = query.filters?.from;
  const toStr = query.filters?.to;

  const createdAt: { gte?: Date; lte?: Date } = {};
  if (fromStr && /^\d{4}-\d{2}-\d{2}$/.test(fromStr)) {
    createdAt.gte = new Date(`${fromStr}T00:00:00+07:00`);
  }
  if (toStr && /^\d{4}-\d{2}-\d{2}$/.test(toStr)) {
    createdAt.lte = new Date(`${toStr}T23:59:59.999+07:00`);
  }

  const where: Prisma.AuditLogWhereInput = {
    ...(q && {
      OR: [
        { actorName: { contains: q, mode: "insensitive" } },
        { entityId: { contains: q } },
        { action: { contains: q, mode: "insensitive" } },
        { reason: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(entity && { entity }),
    ...(action && { action }),
    ...((createdAt.gte || createdAt.lte) && { createdAt }),
  };
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    db.auditLog.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getAuditEntry(actor: Actor, id: string) {
  assertCan(actor.role, "audit.view");
  const row = await db.auditLog.findUnique({ where: { id } });
  if (!row) return null;
  const full = can(actor.role, "orders.viewFullPhone");
  return {
    ...row,
    before: openAuditData(row.before, row.entity, full),
    after: openAuditData(row.after, row.entity, full),
  };
}

/**
 * Riwayat satu record untuk chatter FormPage. Pengguna yang boleh mengelola record itu
 * boleh melihat riwayatnya (bukan seluruh log audit).
 */
export async function recordHistory(actor: Actor, entity: string, entityId: string) {
  const permission =
    entity === "Banner" ||
    entity === "PromoCode" ||
    entity === "FlashSale" ||
    entity === "Announcement"
      ? "promos.manage"
      : entity === "CmsPage" ||
          entity === "Faq" ||
          entity === "NotificationTemplate" ||
          entity === "Review"
        ? "content.manage"
        : entity === "BlacklistEntry"
          ? "fraud.manage"
          : entity === "ReconciliationRun"
            ? "reports.view"
            : entity === "PaymentMethod" || entity === "Supplier" || entity === "SkuSupplier"
              ? "suppliers.manage"
              : entity === "Order" ||
                  entity === "RefundRequest" ||
                  entity === "ManualTask" ||
                  entity === "User"
                ? "orders.view"
                : entity === "WalletAdjustRequest"
                  ? "wallet.adjust.request"
                  : entity === "CmsUser" || entity === "Setting"
                    ? "cms.users.manage"
                    : "catalog.manage";
  if (!can(actor.role, permission) && !can(actor.role, "audit.view")) return [];
  const rows = await db.auditLog.findMany({
    where: { entity, entityId },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  // Dibuka penuh agar "kolom yang berubah" dibandingkan dari nilai asli; nilainya tidak ditampilkan.
  return rows.map((r) => ({
    ...r,
    before: openAuditData(r.before, entity, true),
    after: openAuditData(r.after, entity, true),
  }));
}
