/**
 * Pecah konten CMS (cara top up, S&K) menjadi poin: satu baris = satu poin, nomor/bullet di
 * awal baris dibuang ("1. ", "2) ", "- ", "• ") karena daftar dirender sebagai <ol>.
 */
export function contentLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.replace(/^\s*(?:\d+[.)]|[-•*])\s*/, "").trim())
    .filter(Boolean);
}
