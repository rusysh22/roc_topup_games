/**
 * Peran & izin CMS — 09_CMS_SPEC §5. Satu sumber kebenaran: dipakai server (wajib)
 * dan UI (menyembunyikan menu). UI yang menyembunyikan TIDAK menggantikan cek server.
 */
import type { CmsRole } from "@/generated/prisma/enums";

export const PERMISSIONS = [
  "dashboard.view",
  "orders.view",
  "orders.viewFullPhone",
  "orders.retry",
  "orders.markSuccess",
  "orders.refundBalance",
  "orders.refundManual",
  "wallet.adjust.request",
  "wallet.adjust.approve",
  "customers.manage",
  "catalog.manage",
  "suppliers.manage",
  "promos.manage",
  "content.manage",
  "fraud.manage",
  "reports.view",
  "cms.users.manage",
  "audit.view",
  "analytics.view",
  "security.view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL = new Set<Permission>(PERMISSIONS);

const MATRIX: Record<CmsRole, ReadonlySet<Permission>> = {
  OWNER: ALL,
  OPS: new Set<Permission>([
    "dashboard.view",
    "orders.view",
    "orders.viewFullPhone",
    "orders.retry",
    "orders.markSuccess",
    "orders.refundBalance",
    "wallet.adjust.request",
    "customers.manage",
    "catalog.manage",
    "promos.manage",
    "fraud.manage",
    "analytics.view",
  ]),
  CS: new Set<Permission>([
    "dashboard.view",
    "orders.view",
    "orders.viewFullPhone",
    "orders.refundBalance",
  ]),
  FINANCE: new Set<Permission>([
    "dashboard.view",
    "orders.view",
    "orders.refundBalance",
    "orders.refundManual",
    "wallet.adjust.request",
    "reports.view",
    "audit.view",
  ]),
  CONTENT: new Set<Permission>(["promos.manage", "content.manage"]),
};

export function can(role: CmsRole, permission: Permission): boolean {
  return MATRIX[role].has(permission);
}

export class ForbiddenError extends Error {
  readonly code = "FORBIDDEN";
  constructor(readonly permission: Permission) {
    super(`Tidak punya izin: ${permission}`);
  }
}

export function assertCan(role: CmsRole, permission: Permission): void {
  if (!can(role, permission)) throw new ForbiddenError(permission);
}
