/** Font tampilan yang bisa dipilih Owner di CMS › Setelan toko (D-067). Semua self-host. */
export const STORE_FONTS = ["inter", "jakarta", "lexend"] as const;
export type StoreFont = (typeof STORE_FONTS)[number];

export const DEFAULT_STORE_FONT: StoreFont = "inter";

/** Nama font = nama merek, sama di semua bahasa. */
export const STORE_FONT_NAMES: Record<StoreFont, string> = {
  inter: "Inter",
  jakarta: "Plus Jakarta Sans",
  lexend: "Lexend",
};

export function isStoreFont(v: unknown): v is StoreFont {
  return typeof v === "string" && (STORE_FONTS as readonly string[]).includes(v);
}

export function toStoreFont(v: unknown): StoreFont {
  return isStoreFont(v) ? v : DEFAULT_STORE_FONT;
}
