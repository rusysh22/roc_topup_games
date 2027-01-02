/**
 * Total checkout per metode bayar (02 CHK-12/13, 05 PaymentMethod). Fungsi murni, uang bigint
 * Rupiah — tidak ada float. Dipakai klien untuk tampilan dan (Batch 05) server untuk mengunci
 * total order, jadi rumus hanya ada di satu tempat.
 *
 *   biaya = feeFlat + ceil(subtotal × feeBp / 10000)   (0 bila biaya ditanggung toko)
 *   total = subtotal + biaya
 *
 * Batas min/maks gateway berlaku pada jumlah yang ditagih (total), maxAmount 0 = tanpa batas.
 */

import type { L10n } from "@/components/store/types";
import type { Locale } from "@/i18n/config";
import { formatMoney, formatScaled } from "../format";

export type PaymentGroup = "BALANCE" | "QRIS" | "EWALLET" | "VA" | "RETAIL";

/** Urutan grup di checkout (CHK-11). */
export const PAYMENT_GROUPS: readonly PaymentGroup[] = [
  "BALANCE",
  "QRIS",
  "EWALLET",
  "VA",
  "RETAIL",
];

export type PayMethod = {
  code: string;
  group: PaymentGroup;
  name: L10n;
  logoUrl?: string;
  feeFlat: bigint;
  /** Basis poin: 100 = 1%. */
  feeBp: number;
  feePaidBy: "BUYER" | "STORE";
  minAmount: bigint;
  /** 0n = tanpa batas atas. */
  maxAmount: bigint;
};

export type MethodQuote = {
  code: string;
  fee: bigint;
  total: bigint;
  /** null = bisa dipilih. */
  blocked: { kind: "min" | "max"; amount: bigint } | null;
};

const BP = 10_000n;

/** Persen dari basis poin tanpa nol berlebih: 70 → "0,7%", 100 → "1%". */
function percentText(bp: number, locale: Locale): string {
  const raw = formatScaled(bp, 2, locale);
  return `${raw.replace(/[,.]?0+$/, "")}%`;
}

/**
 * Aturan biaya metode sebelum nominal dipilih (feedback klien: "QRIS 0,7%", "VA Rp 4.000").
 * `null` = tanpa biaya bagi pembeli.
 */
export function feeRuleText(method: PayMethod, locale: Locale): string | null {
  if (method.feePaidBy === "STORE" || (method.feeBp <= 0 && method.feeFlat <= 0n)) return null;
  const parts: string[] = [];
  if (method.feeBp > 0) parts.push(percentText(method.feeBp, locale));
  if (method.feeFlat > 0n) parts.push(formatMoney(method.feeFlat, locale));
  return parts.join(" + ");
}

/** Hitung maks poin yang bisa ditukar (PRD §7.6: maks 50% subtotal atau maxBp). */
export function maxRedeemablePoints(
  subtotal: bigint,
  availablePoints: number,
  maxBp = 5000,
  valueIdr = 1,
): number {
  if (subtotal <= 0n || availablePoints <= 0 || maxBp <= 0 || valueIdr <= 0) return 0;
  const maxDiscount = (subtotal * BigInt(maxBp)) / BP;
  const maxBySub = Number(maxDiscount / BigInt(valueIdr));
  return Math.max(0, Math.min(availablePoints, maxBySub));
}

/**
 * Poin yang didapat dari harga bersih (setelah promo, tanpa biaya metode).
 * Satu rumus untuk tampilan checkout dan pencatatan poin di server. Pesanan yang memakai poin
 * tidak mendapat poin; dengan atau tanpa kode promo tetap mendapat (D-073).
 */
export function pointsForNet(
  netSubtotal: bigint,
  rateBp: number,
  valueIdr = 1,
  pointsUsed = 0,
): number {
  if (pointsUsed > 0) return 0;
  if (netSubtotal <= 0n || rateBp <= 0 || valueIdr <= 0) return 0;
  return Number((netSubtotal * BigInt(rateBp)) / (BP * BigInt(valueIdr)));
}

export function pointDiscountAmount(pointsUsed: number, valueIdr = 1): bigint {
  if (pointsUsed <= 0 || valueIdr <= 0) return 0n;
  return BigInt(Math.trunc(pointsUsed)) * BigInt(valueIdr);
}

/** Hitung diskon promo bigint tanpa float (PERCENT memakai basis poin, 1000 = 10%). */
export function computePromoDiscount(
  promo: { type: "PERCENT" | "FLAT"; value: bigint; maxDiscount: bigint },
  subtotal: bigint,
): bigint {
  if (subtotal <= 0n || promo.value <= 0n) return 0n;
  let disc = promo.type === "FLAT" ? promo.value : (subtotal * promo.value) / BP;
  if (promo.type === "PERCENT" && promo.maxDiscount > 0n && disc > promo.maxDiscount) {
    disc = promo.maxDiscount;
  }
  return disc > subtotal ? subtotal : disc;
}

/** ceil(a / b) untuk a ≥ 0, b > 0 — tanpa float. */
export function ceilDiv(a: bigint, b: bigint): bigint {
  if (a < 0n || b <= 0n) throw new RangeError("ceilDiv butuh a ≥ 0 dan b > 0");
  return (a + b - 1n) / b;
}

export function methodFee(method: PayMethod, subtotal: bigint): bigint {
  if (subtotal < 0n) throw new RangeError("subtotal negatif");
  if (method.feePaidBy === "STORE") return 0n;
  return method.feeFlat + ceilDiv(subtotal * BigInt(method.feeBp), BP);
}

export function quoteMethod(method: PayMethod, subtotal: bigint): MethodQuote {
  const fee = methodFee(method, subtotal);
  const total = subtotal + fee;
  let blocked: MethodQuote["blocked"] = null;
  if (total < method.minAmount) blocked = { kind: "min", amount: method.minAmount };
  else if (method.maxAmount > 0n && total > method.maxAmount)
    blocked = { kind: "max", amount: method.maxAmount };
  return { code: method.code, fee, total, blocked };
}

/**
 * Kutipan semua metode + kode metode termurah (total terkecil di antara yang bisa dipilih;
 * seri → yang tampil lebih dulu). Tanpa nominal terpilih (subtotal null) tidak ada termurah.
 */
export function quoteMethods(
  methods: readonly PayMethod[],
  subtotal: bigint | null,
): { quotes: Record<string, MethodQuote>; cheapest: string | null } {
  const quotes: Record<string, MethodQuote> = {};
  if (subtotal === null) return { quotes, cheapest: null };
  let cheapest: MethodQuote | null = null;
  for (const m of methods) {
    const q = quoteMethod(m, subtotal);
    quotes[m.code] = q;
    if (!q.blocked && (cheapest === null || q.total < cheapest.total)) cheapest = q;
  }
  return { quotes, cheapest: cheapest?.code ?? null };
}
