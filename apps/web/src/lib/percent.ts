import type { Locale } from "@/i18n/config";

/** Basis poin → teks persen (750 → "7.5" / "7,5"). */
export function bpToPct(bp: number, locale: Locale): string {
  const s = (bp / 100).toString();
  return locale === "id" ? s.replace(".", ",") : s;
}
export function pctToBp(text: string): number | null {
  const n = Number(text.replace(",", ".").trim() || "0");
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}
