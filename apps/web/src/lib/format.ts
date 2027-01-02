import type { Locale } from "@/i18n/config";

/**
 * Format angka & uang — 02_PRD I18N-04.
 *   id: `Rp 12.500`   ·  en/ko: `IDR 12,500`
 *
 * Uang selalu `bigint` Rupiah (04 DON'T #1), jadi tidak ada float di sini.
 * Pengelompokan ribuan ditulis manual (bukan Intl) supaya keluaran server dan
 * browser identik byte-per-byte → tidak ada hydration mismatch antar ICU.
 */

const GROUP: Record<Locale, string> = { id: ".", en: ",", ko: "," };
const DECIMAL: Record<Locale, string> = { id: ",", en: ".", ko: "." };

function groupDigits(digits: string, separator: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/** Bilangan bulat (bigint atau number bulat) dengan pemisah ribuan sesuai locale. */
export function formatInteger(value: bigint | number, locale: Locale): string {
  const asBig = typeof value === "bigint" ? value : BigInt(Math.trunc(value));
  const negative = asBig < 0n;
  const digits = (negative ? -asBig : asBig).toString();
  return `${negative ? "-" : ""}${groupDigits(digits, GROUP[locale])}`;
}

/**
 * Jumlah penjualan ringkas: di bawah 1.000 angka asli, lalu dibulatkan ke bawah per ribu/juta
 * ("1k+", "45k+", "1M+"), sama di semua bahasa (D-073).
 */
export function formatSoldCount(count: number): string {
  const n = Math.max(0, Math.trunc(count));
  if (n < 1_000) return String(n);
  if (n < 1_000_000) return `${Math.trunc(n / 1_000)}k+`;
  return `${Math.trunc(n / 1_000_000)}M+`;
}

/** Nominal Rupiah. Negatif ditulis dengan tanda minus tipografis (−Rp 2.000). */
export function formatMoney(amount: bigint, locale: Locale): string {
  // Feedback klien Maple: "Rp" di semua bahasa (pembeli mengenal simbol Rupiah).
  const prefix = "Rp ";
  const negative = amount < 0n;
  const body = formatInteger(negative ? -amount : amount, locale);
  return `${negative ? "−" : ""}${prefix}${body}`;
}

/**
 * Desimal dari bilangan bulat berskala, mis. rating 49 dengan `scale` 1 → "4,9" / "4.9".
 * Menghindari float untuk nilai tampilan yang disimpan sebagai integer.
 */
export function formatScaled(value: number, scale: number, locale: Locale): string {
  const factor = 10 ** scale;
  const whole = Math.trunc(value / factor);
  const fraction = Math.abs(value % factor)
    .toString()
    .padStart(scale, "0");
  return `${formatInteger(whole, locale)}${DECIMAL[locale]}${fraction}`;
}

/** Persen diskon bulat dari harga coret & harga jual (bigint), dibulatkan ke bawah. */
export function discountPercent(price: bigint, compareAt: bigint): number {
  if (compareAt <= 0n || price >= compareAt) return 0;
  return Number(((compareAt - price) * 100n) / compareAt);
}

/** Pecah detik menjadi [jam, menit, detik] dua digit. */
export function splitDuration(totalSeconds: number): [string, string, string] {
  const s = Math.max(0, Math.floor(totalSeconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  return [pad(Math.floor(s / 3600)), pad(Math.floor((s % 3600) / 60)), pad(s % 60)];
}

/** Offset WIB (Asia/Jakarta, tanpa DST) dalam milidetik. */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Tanggal-waktu WIB yang stabil di server & klien (tanpa Intl/zona mesin):
 * `2026-12-11 17:53 WIB`. Dipakai CMS (list, chatter).
 */
export function formatDateTimeWib(date: Date): string {
  const d = new Date(date.getTime() + WIB_OFFSET_MS);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())} WIB`;
}

/** Nilai `<input type="datetime-local">` dalam WIB, mis. `2026-12-11T17:53`. */
export function toWibInputValue(date: Date | null | undefined): string {
  if (!date) return "";
  const d = new Date(date.getTime() + WIB_OFFSET_MS);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/** Kebalikan `toWibInputValue`: `2026-12-11T17:53` (WIB) → ISO dengan zona +07:00. */
export function fromWibInputValue(value: string): string {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? `${value}:00+07:00` : value;
}

const MONTHS: Record<Locale, readonly string[]> = {
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ko: ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"],
};

/** Tanggal WIB singkat untuk storefront: `11 Des 2026` / `11 Dec 2026` / `2026년 12월 11일`. */
export function formatDateWib(date: Date, locale: Locale): string {
  const d = new Date(date.getTime() + WIB_OFFSET_MS);
  if (locale === "ko") {
    return `${d.getUTCFullYear()}년 ${MONTHS.ko[d.getUTCMonth()]} ${d.getUTCDate()}일`;
  }
  return `${d.getUTCDate()} ${MONTHS[locale][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Tanggal + jam WIB untuk storefront: `11 Des 2026, 17:53` / `11 Dec 2026, 17:53`. */
export function formatDateTimeShortWib(date: Date, locale: Locale): string {
  const d = new Date(date.getTime() + WIB_OFFSET_MS);
  return `${formatDateWib(date, locale)}, ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}
