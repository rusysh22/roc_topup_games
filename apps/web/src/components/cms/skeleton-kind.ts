import { CMS_MODULES } from "../layout/modules";

const LIST_PATHS = new Set<string>(CMS_MODULES.flatMap((m) => m.items.map((i) => i.href)));
/** Menu yang isinya formulir, bukan daftar. */
const FORM_PATHS = new Set(["/cms/settings/store", "/cms/content/settings"]);

export type CmsSkeletonKind = "list" | "report" | "form";

/** Pola skeleton dari alamat tujuan (tanpa locale): tiga pola untuk semua layar CMS (D-074). */
export function cmsSkeletonKind(path: string): CmsSkeletonKind {
  if (path === "/cms" || path === "/cms/dashboard" || path.startsWith("/cms/reports"))
    return "report";
  if (FORM_PATHS.has(path)) return "form";
  return LIST_PATHS.has(path) ? "list" : "form";
}
