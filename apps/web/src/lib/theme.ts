/**
 * Preferensi tema (D-039). `system` = ikuti `prefers-color-scheme` (browser tanpa dukungan → gelap).
 * Disimpan di cookie agar skrip `<head>` memasang `data-theme` sebelum render pertama
 * (tanpa kedip), dan halaman tetap bisa dirender statis (server tidak membaca cookie).
 */
export const THEME_COOKIE = "rd_theme";
export const THEMES = ["system", "light", "dark"] as const;
export type ThemePref = (typeof THEMES)[number];

export function parseTheme(value: string | null | undefined): ThemePref {
  return value === "light" || value === "dark" ? value : "system";
}

/** Skrip inline `<head>`: baca cookie → set `data-theme` pada `<html>` (system = tanpa atribut). */
export const THEME_BOOT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark)/);if(m)document.documentElement.setAttribute("data-theme",m[1]);}catch(e){}})();`;

/** Terapkan & simpan pilihan (dipanggil dari tombol tema di browser). */
export function applyTheme(pref: ThemePref): void {
  const root = document.documentElement;
  if (pref === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", pref);
  document.cookie = `${THEME_COOKIE}=${pref}; path=/; max-age=31536000; samesite=lax`;
}
