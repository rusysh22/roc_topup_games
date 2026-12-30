/**
 * Batas beli mingguan (D-056): N kali per akun website DAN per ID game, reset Minggu 00.00 WIB.
 * Fungsi murni; penegakannya di `server/orders/weekly-limit.ts`.
 */
const WIB_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;

/** Minggu 00.00 WIB terakhir (termasuk hari ini bila hari Minggu). */
export function limitWeekStart(now: Date): Date {
  const wib = new Date(now.getTime() + WIB_MS);
  const midnight = Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate());
  return new Date(midnight - wib.getUTCDay() * DAY_MS - WIB_MS);
}

/**
 * ID game pembanding = field akun pertama di skema (User ID). Server/zona diabaikan supaya batas
 * tidak bisa dilewati dengan mengganti zona; nol di depan & huruf besar disamakan.
 */
export function limitGameId(account: unknown, key: string | undefined): string {
  if (!key || typeof account !== "object" || account === null) return "";
  const raw = (account as Record<string, unknown>)[key];
  if (typeof raw !== "string") return "";
  const value = raw.trim().toLowerCase();
  return /^\d+$/.test(value) ? value.replace(/^0+(?=\d)/, "") : value;
}
