import { isItemTheme, type ItemTheme } from "./item-theme";

/**
 * Preset ikon nominal (D-046, D-064). Dipakai toko (render) & CMS/server (validasi).
 * `diamond` = otomatis: gambar dipilih dari nama item & game. Sisanya memaksa satu gambar.
 */
export const ICON_PRESETS = [
  "diamond",
  "gem",
  "vp",
  "uc",
  "cp",
  "delta",
  "genesis",
  "oneiric",
  "token",
  "crystal",
  "robux",
  "coin",
  "cash",
  "pulsa",
  "voucher",
  "star",
  "ticket",
  "crown",
  "bolt",
  "gift",
] as const;
export type IconPreset = (typeof ICON_PRESETS)[number];

export function isIconPreset(v: string): v is IconPreset {
  return (ICON_PRESETS as readonly string[]).includes(v);
}

/** `theme` = hasil pilihan otomatis dari server (`itemThemeFor`). */
export type ItemIconSpec = { preset: IconPreset; theme?: ItemTheme; imageUrl?: string | null };

/** Tema gambar 3D untuk ikon ini; null = ikon datar (bintang, tiket, …). */
export function iconTheme(spec?: ItemIconSpec | null): ItemTheme | null {
  if (!spec || spec.preset === "diamond") return spec?.theme ?? "gem";
  return isItemTheme(spec.preset) ? spec.preset : null;
}
