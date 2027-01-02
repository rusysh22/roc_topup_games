import { CMS_MODULES } from "../layout/modules";

const LIST_PATHS = new Set<string>(CMS_MODULES.flatMap((m) => m.items.map((i) => i.href)));
/** Menu yang isinya formulir, bukan daftar. */
const FORM_PATHS = new Set(["/cms/settings/store", "/cms/content/settings"]);

/** Kartu angka + grafik. */
const REPORT_PATHS = new Set([
  "/cms",
  "/cms/dashboard",
  "/cms/analytics",
  "/cms/security",
  "/cms/security/integrity",
]);

export type CmsSkeletonKind = "list" | "report" | "form";

/** Pola skeleton dari alamat tujuan (tanpa locale): tiga pola untuk semua layar CMS (D-074). */
export function cmsSkeletonKind(path: string): CmsSkeletonKind {
  if (REPORT_PATHS.has(path) || path.startsWith("/cms/reports")) return "report";
  if (FORM_PATHS.has(path)) return "form";
  return LIST_PATHS.has(path) ? "list" : "form";
}
