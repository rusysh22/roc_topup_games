import type { Route } from "next";

import type { Locale } from "@/i18n/config";

/**
 * Bangun path storefront berprefiks locale, mis. `localePath("id", "/topup/ml")` → `/id/topup/ml`.
 *
 * Satu-satunya tempat cast ke `Route`: `typedRoutes` menolak path yang dibentuk runtime
 * atau rute yang baru dibuat batch berikutnya (topup → Batch 03, login → Batch 04,
 * halaman statis → Batch 08). Saat rute itu ada, cast ini tetap aman.
 */
export function localePath(locale: Locale, path = ""): Route {
  const clean = path === "" || path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `/${locale}${clean}` as Route;
}
