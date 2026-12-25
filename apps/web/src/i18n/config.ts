/**
 * Konfigurasi i18n — 02_PRD §6.10 I18N-01/02.
 * Default `id`; rute `/id`, `/en`, `/ko`; `/` dialihkan per cookie → Accept-Language → `id`.
 *
 * `ko` (Batch 13) hanya untuk teks UI storefront. Konten DB (kolom `*Id`/`*En`), CMS, dan
 * email tetap dwibahasa id/en: locale `ko` membaca konten bahasa Inggris (`contentLocale`).
 */

export const LOCALES = ["id", "en", "ko"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "id";

/** Bahasa konten DB, CMS, dan email: hanya id/en. */
export type ContentLocale = "id" | "en";

/** Locale UI → bahasa konten. `ko` memakai konten Inggris (konten Korea belum diisi di CMS). */
export function contentLocale(locale: string | null | undefined): ContentLocale {
  return locale === "en" || locale === "ko" ? "en" : "id";
}

/** Nilai Open Graph `og:locale`. */
export const OG_LOCALE: Record<Locale, string> = { id: "id_ID", en: "en_US", ko: "ko_KR" };

/** Nama cookie pilihan bahasa. Tidak sensitif rahasia. */
export const LOCALE_COOKIE = "rd_locale";

/** Umur cookie 1 tahun (detik). */
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: string | undefined | null): value is Locale {
  return value === "id" || value === "en" || value === "ko";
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
