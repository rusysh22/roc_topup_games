/**
 * Konfigurasi i18n — 02_PRD §6.10 I18N-01/02.
 * Default `id`; rute `/id` & `/en`; `/` dialihkan per cookie → Accept-Language → `id`.
 */

export const LOCALES = ["id", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "id";

/** Nama cookie pilihan bahasa. Tidak sensitif rahasia. */
export const LOCALE_COOKIE = "rd_locale";

/** Umur cookie 1 tahun (detik). */
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: string | undefined | null): value is Locale {
  return value === "id" || value === "en";
}

/**
 * Pilih locale dari `Accept-Language` (mis. `en-US,en;q=0.9,id;q=0.8`).
 * Mengembalikan `null` bila tidak ada kecocokan, agar pemanggil bisa jatuh ke default.
 */
export function matchAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;

  const ranked = header
    .split(",")
    .map((part) => {
      const [tag = "", qPart] = part.trim().split(";");
      const q = qPart?.startsWith("q=") ? Number.parseFloat(qPart.slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), q: Number.isFinite(q) ? q : 0 };
    })
    .filter((entry) => entry.tag.length > 0 && entry.q > 0)
    .sort((a, b) => b.q - a.q);

  for (const { tag } of ranked) {
    const primary = tag.split("-")[0];
    if (isLocale(primary)) return primary;
  }

  return null;
}

/**
 * Urutan prioritas I18N-01: cookie → Accept-Language → default (`id`).
 */
export function resolveLocale(input: {
  cookieValue?: string | undefined;
  acceptLanguage?: string | null | undefined;
}): Locale {
  if (isLocale(input.cookieValue)) return input.cookieValue;
  return matchAcceptLanguage(input.acceptLanguage) ?? DEFAULT_LOCALE;
}
