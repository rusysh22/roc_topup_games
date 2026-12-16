import { History, LayoutGrid, Megaphone, Package, Settings, type LucideIcon } from "lucide-react";

import type { Permission } from "@/server/policy";

/**
 * Registry modul CMS tunggal — 09 §1 (pola roc_tax). Beranda modul, sidebar, breadcrumb,
 * dan command palette dirender dari sini. Modul hanya tampil bila peran punya izinnya;
 * server tetap mengecek izin di setiap halaman & aksi.
 *
 * Label lewat kamus: `cms.modules.<id>.label/hint` dan `cms.items.<item>`.
 * Modul lain (Pesanan, Supplier, Pembayaran, …) didaftarkan saat batch-nya dibangun.
 */
export type CmsItemId =
  | "games"
  | "categories"
  | "skus"
  | "skuGroups"
  | "accountSchemas"
  | "banners"
  | "cmsUsers"
  | "audit";

export type CmsModuleId = "catalog" | "promotions" | "settings";

export type CmsItem = { id: CmsItemId; href: string; permission: Permission };

export type CmsModule = {
  id: CmsModuleId;
  icon: LucideIcon;
  accent: "volt" | "peach" | "bone";
  href: string;
  items: readonly CmsItem[];
};

export const CMS_MODULES: readonly CmsModule[] = [
  {
    id: "catalog",
    icon: Package,
    accent: "volt",
    href: "/cms/catalog/games",
    items: [
      { id: "games", href: "/cms/catalog/games", permission: "catalog.manage" },
      { id: "skus", href: "/cms/catalog/skus", permission: "catalog.manage" },
      { id: "skuGroups", href: "/cms/catalog/sku-groups", permission: "catalog.manage" },
      { id: "categories", href: "/cms/catalog/categories", permission: "catalog.manage" },
      { id: "accountSchemas", href: "/cms/catalog/account-schemas", permission: "catalog.manage" },
    ],
  },
  {
    id: "promotions",
    icon: Megaphone,
    accent: "peach",
    href: "/cms/promotions/banners",
    items: [{ id: "banners", href: "/cms/promotions/banners", permission: "promos.manage" }],
  },
  {
    id: "settings",
    icon: Settings,
    accent: "bone",
    href: "/cms/settings/users",
    items: [
      { id: "cmsUsers", href: "/cms/settings/users", permission: "cms.users.manage" },
      { id: "audit", href: "/cms/settings/audit", permission: "audit.view" },
    ],
  },
];

export const HOME_ICON = LayoutGrid;
export const AUDIT_ICON = History;

/** Modul & item yang boleh dilihat, dengan `href` modul diarahkan ke item pertama yang boleh. */
export function visibleModules(canAccess: (p: Permission) => boolean): CmsModule[] {
  return CMS_MODULES.map((m) => ({ ...m, items: m.items.filter((i) => canAccess(i.permission)) }))
    .filter((m) => m.items.length > 0)
    .map((m) => ({ ...m, href: m.items[0]!.href }));
}

/** Modul aktif dari pathname tanpa locale, mis. "/cms/catalog/skus/abc" → catalog. */
export function activeModule(path: string): { module?: CmsModule; item?: CmsItem } {
  for (const m of CMS_MODULES) {
    for (const i of m.items) {
      if (path === i.href || path.startsWith(`${i.href}/`)) return { module: m, item: i };
    }
  }
  return {};
}
