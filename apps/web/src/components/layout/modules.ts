import {
  BarChart3,
  CreditCard,
  FileSpreadsheet,
  FileText,
  History,
  LayoutGrid,
  Megaphone,
  MessageSquare,
  Package,
  ReceiptText,
  Settings,
  ShieldCheck,
  TrendingUp,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { Permission } from "@/server/policy";

/**
 * Registry modul CMS tunggal — 09 §1 (pola roc_tax). Beranda modul, sidebar, breadcrumb,
 * dan command palette dirender dari sini. Modul hanya tampil bila peran punya izinnya;
 * server tetap mengecek izin di setiap halaman & aksi.
 *
 * Label lewat kamus: `cms.modules.<id>.label/hint` dan `cms.items.<item>`.
 * Modul lain (Supplier, Pelanggan, …) didaftarkan saat batch-nya dibangun.
 */
export type CmsItemId =
  | "dashboardOverview"
  | "ordersAll"
  | "ordersAction"
  | "ordersManual"
  | "ordersRefunds"
  | "customersList"
  | "pointsList"
  | "promoRedemptions"
  | "articles"
  | "walletAdjustments"
  | "resellerApps"
  | "customersBlacklist"
  | "paymentMethods"
  | "paymentReconciliation"
  | "suppliersList"
  | "supplierMappings"
  | "games"
  | "categories"
  | "skus"
  | "skuGroups"
  | "accountSchemas"
  | "aliases"
  | "promosList"
  | "flashSales"
  | "banners"
  | "announcements"
  | "contentPages"
  | "contentFaqs"
  | "contentNotifications"
  | "contentSettings"
  | "reviewsList"
  | "reportsSales"
  | "reportsProfit"
  | "reportsMethods"
  | "reportsSuppliers"
  | "reportsManual"
  | "webAnalytics"
  | "securityOverview"
  | "securityEvents"
  | "securityIntegrity"
  | "securityTrail"
  | "cmsUsers"
  | "storeSettings"
  | "audit";

export type CmsModuleId =
  | "dashboard"
  | "orders"
  | "customers"
  | "payments"
  | "suppliers"
  | "catalog"
  | "promotions"
  | "content"
  | "reviews"
  | "reports"
  | "analytics"
  | "security"
  | "settings";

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
    id: "dashboard",
    icon: BarChart3,
    accent: "volt",
    href: "/cms/dashboard",
    items: [{ id: "dashboardOverview", href: "/cms/dashboard", permission: "dashboard.view" }],
  },
  {
    id: "orders",
    icon: ReceiptText,
    accent: "volt",
    href: "/cms/orders",
    items: [
      { id: "ordersAll", href: "/cms/orders", permission: "orders.view" },
      { id: "ordersAction", href: "/cms/orders/action", permission: "orders.view" },
      { id: "ordersManual", href: "/cms/orders/manual", permission: "orders.view" },
      { id: "ordersRefunds", href: "/cms/orders/refunds", permission: "orders.view" },
    ],
  },
  {
    id: "customers",
    icon: Users,
    accent: "volt",
    href: "/cms/customers",
    items: [
      { id: "customersList", href: "/cms/customers", permission: "orders.view" },
      {
        id: "walletAdjustments",
        href: "/cms/customers/adjustments",
        permission: "wallet.adjust.request",
      },
      { id: "pointsList", href: "/cms/customers/points", permission: "orders.view" },
      { id: "resellerApps", href: "/cms/customers/resellers", permission: "catalog.manage" },
      { id: "customersBlacklist", href: "/cms/customers/blacklist", permission: "fraud.manage" },
    ],
  },
  {
    id: "payments",
    icon: CreditCard,
    accent: "bone",
    href: "/cms/payments/methods",
    items: [
      { id: "paymentMethods", href: "/cms/payments/methods", permission: "suppliers.manage" },
      {
        id: "paymentReconciliation",
        href: "/cms/payments/reconciliation",
        permission: "reports.view",
      },
    ],
  },
  {
    id: "suppliers",
    icon: Truck,
    accent: "volt",
    href: "/cms/suppliers",
    items: [
      { id: "suppliersList", href: "/cms/suppliers", permission: "suppliers.manage" },
      {
        id: "supplierMappings",
        href: "/cms/suppliers/mappings",
        permission: "suppliers.manage",
      },
    ],
  },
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
      { id: "aliases", href: "/cms/catalog/aliases", permission: "catalog.manage" },
    ],
  },
  {
    id: "promotions",
    icon: Megaphone,
    accent: "peach",
    href: "/cms/promotions/promos",
    items: [
      { id: "promosList", href: "/cms/promotions/promos", permission: "promos.manage" },
      {
        id: "promoRedemptions",
        href: "/cms/promotions/redemptions",
        permission: "promos.manage",
      },
      { id: "flashSales", href: "/cms/promotions/flash-sales", permission: "promos.manage" },
      { id: "banners", href: "/cms/promotions/banners", permission: "promos.manage" },
      { id: "announcements", href: "/cms/promotions/announcements", permission: "promos.manage" },
      { id: "articles", href: "/cms/promotions/articles", permission: "promos.manage" },
    ],
  },
  {
    id: "content",
    icon: FileText,
    accent: "bone",
    href: "/cms/content/pages",
    items: [
      { id: "contentPages", href: "/cms/content/pages", permission: "content.manage" },
      { id: "contentFaqs", href: "/cms/content/faqs", permission: "content.manage" },
      {
        id: "contentNotifications",
        href: "/cms/content/notifications",
        permission: "content.manage",
      },
      { id: "contentSettings", href: "/cms/content/settings", permission: "content.manage" },
    ],
  },
  {
    id: "reviews",
    icon: MessageSquare,
    accent: "bone",
    href: "/cms/reviews",
    items: [{ id: "reviewsList", href: "/cms/reviews", permission: "content.manage" }],
  },
  {
    id: "reports",
    icon: FileSpreadsheet,
    accent: "volt",
    href: "/cms/reports",
    items: [
      { id: "reportsSales", href: "/cms/reports", permission: "reports.view" },
      { id: "reportsProfit", href: "/cms/reports/profit", permission: "reports.view" },
      { id: "reportsMethods", href: "/cms/reports/methods", permission: "reports.view" },
      { id: "reportsSuppliers", href: "/cms/reports/suppliers", permission: "reports.view" },
      { id: "reportsManual", href: "/cms/reports/manual", permission: "reports.view" },
    ],
  },
  {
    id: "analytics",
    icon: TrendingUp,
    accent: "volt",
    href: "/cms/analytics",
    items: [{ id: "webAnalytics", href: "/cms/analytics", permission: "analytics.view" }],
  },
  {
    id: "security",
    icon: ShieldCheck,
    accent: "peach",
    href: "/cms/security",
    items: [
      { id: "securityOverview", href: "/cms/security", permission: "security.view" },
      { id: "securityEvents", href: "/cms/security/events", permission: "security.view" },
      { id: "securityIntegrity", href: "/cms/security/integrity", permission: "security.view" },
      { id: "securityTrail", href: "/cms/security/trail", permission: "audit.view" },
    ],
  },
  {
    id: "settings",
    icon: Settings,
    accent: "bone",
    href: "/cms/settings/users",
    items: [
      { id: "cmsUsers", href: "/cms/settings/users", permission: "cms.users.manage" },
      { id: "storeSettings", href: "/cms/settings/store", permission: "cms.users.manage" },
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
    // Urutkan item terpanjang dulu agar `/cms/orders/action` menang atas `/cms/orders`.
    const ordered = [...m.items].sort((a, b) => b.href.length - a.href.length);
    for (const i of ordered) {
      if (path === i.href || path.startsWith(`${i.href}/`)) return { module: m, item: i };
    }
  }
  return {};
}
