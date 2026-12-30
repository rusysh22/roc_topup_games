import { contentLocale, type ContentLocale, type Locale } from "@/i18n/config";

/**
 * Bentuk data tampilan storefront. Batch 01 diisi fixture; mulai Batch 02 dipetakan dari
 * DB oleh `server/catalog/storefront.ts`. Teks konten bilingual (I18N-03) → `L10n`.
 * Uang = bigint Rupiah.
 */

/** Teks konten DB dwibahasa. Locale `ko` membaca `en` — pakai `text(l10n, locale)`. */
export type L10n = Record<ContentLocale, string>;

/** Ambil teks konten untuk locale UI (`ko` → `en`). */
export function text<T>(value: Record<ContentLocale, T>, locale: Locale): T {
  return value[contentLocale(locale)];
}
export type ArtIndex = 1 | 2 | 3 | 4 | 5 | 6;

export type Banner = {
  id: string;
  tag: L10n;
  /** Judul dipecah: [sebelum, kata aksen hijau, sesudah] — maks satu aksen (07 §2). */
  title: Record<ContentLocale, readonly [string, string, string]>;
  cta: L10n;
  href: string;
  /** Angka besar bergaris di kanan bawah banner, mis. "-20%". */
  big: string;
  /** Gambar latar dari CMS; tanpa gambar → pola placeholder `.art-banner`. */
  imageUrl?: string;
};

export type Product = {
  slug: string;
  name: string;
  /** Nama EN (opsional; kosong → `name`). */
  nameEn?: string;
  publisher?: string;
  /** Inisial pada sampul placeholder sampai aset resmi tersedia (OI-05). */
  initials: string;
  art: ArtIndex;
  region?: string;
  /** Jumlah varian region dalam satu kartu (≥2 → label "5 region", bukan bendera). */
  regionCount?: number;
  /** Slug kategori. */
  category: string;
  coverUrl?: string;
};

export type CategoryTab = { key: string; label: L10n };

export type FlashItem = {
  slug: string;
  game: string;
  item: L10n;
  price: bigint;
  compareAt: bigint;
  stockLeft: number;
  stockTotal: number;
};

/** Terlaris: logo game + nama developer/publisher (feedback klien, mis. MLBB · Moonton). */
export type HotItem = {
  slug: string;
  name: string;
  nameEn?: string;
  initials: string;
  /** Developer/publisher dari CMS; kosong → nama item terlaris. */
  publisher: string;
  coverUrl?: string;
  detail: L10n;
};

/** Angka kepercayaan (H9). Rating berskala ×10 agar tanpa float. */
export type TrustData = {
  transactions: number;
  avgDeliverySeconds: number;
  ratingX10: number;
  reviews: number;
  paymentMethods: number;
};

/** Nama tampil sesuai locale dengan fallback ke ID (I18N-03). */
export function localized(locale: Locale, id: string, en: string | undefined): string {
  return contentLocale(locale) === "en" && en ? en : id;
}
