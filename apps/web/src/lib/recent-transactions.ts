import { maskReviewerName } from "./reviews";

/**
 * Transaksi terbaru di beranda (paket 360X, Batch 13). Fungsi murni agar bisa diuji tanpa DB.
 * Yang boleh tampil: nama tersamar, nama game & produk, waktu relatif. Tidak pernah: ID game,
 * email, nomor WA, nominal bayar.
 */
export type RecentTransaction = {
  buyer: string;
  gameSlug: string;
  gameName: { id: string; en: string };
  skuName: { id: string; en: string };
  minutesAgo: number;
};

/** Nama akun toko diutamakan; tamu memakai nickname game yang dicek; terakhir 2 digit WA. */
export function maskBuyer(input: {
  userName?: string | null;
  nickname?: string | null;
  phone?: string | null;
}): string {
  const name = input.userName?.trim() || input.nickname?.trim() || "";
  return maskReviewerName(name, input.phone ?? "");
}

export function minutesBetween(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 60_000));
}

/** Bucket waktu relatif: kunci i18n + nilai. */
export function relativeAgo(minutes: number): {
  key: "justNow" | "minutesAgo" | "hoursAgo" | "daysAgo";
  n: number;
} {
  if (minutes < 1) return { key: "justNow", n: 0 };
  if (minutes < 60) return { key: "minutesAgo", n: minutes };
  if (minutes < 60 * 24) return { key: "hoursAgo", n: Math.floor(minutes / 60) };
  return { key: "daysAgo", n: Math.floor(minutes / (60 * 24)) };
}
