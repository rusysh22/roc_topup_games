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

/**
 * Path/URL yang dibentuk saat runtime (query string, `?next=` yang sudah lolos `safeNext`,
 * URL OAuth dari Better Auth) → `Route` untuk `redirect()`/`Link`. Jangan dipakai untuk
 * nilai mentah dari pengguna tanpa validasi.
 */
export function toRoute(pathOrUrl: string): Route {
  return pathOrUrl as Route;
}
