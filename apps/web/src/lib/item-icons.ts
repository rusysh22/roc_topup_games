/** Preset ikon nominal (D-046). Dipakai toko (render) & CMS/server (validasi). */
export const ICON_PRESETS = [
  "diamond",
  "coin",
  "crystal",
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

export type ItemIconSpec = { preset: IconPreset; imageUrl?: string | null };
