/** Efek dekoratif toko yang bisa diatur di CMS › Setelan toko (D-048). */
export const STORE_EFFECTS = ["none", "neon", "christmas", "newyear", "ramadan", "sakura"] as const;
export type StoreEffect = (typeof STORE_EFFECTS)[number];

export function isStoreEffect(v: unknown): v is StoreEffect {
  return typeof v === "string" && (STORE_EFFECTS as readonly string[]).includes(v);
}

/**
 * Efek yang berlaku sekarang: `until` (YYYY-MM-DD, WIB) lewat → "none". Tanggal kosong =
 * tanpa batas.
 */
export function activeEffect(effect: StoreEffect, until: string, now = new Date()): StoreEffect {
  if (effect === "none" || !until) return effect;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) return effect;
  // Akhir hari WIB (UTC+7) pada tanggal tersebut.
  const end = new Date(`${until}T23:59:59+07:00`);
  return now.getTime() > end.getTime() ? "none" : effect;
}
