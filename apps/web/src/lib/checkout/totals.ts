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

export type PaymentGroup = "QRIS" | "EWALLET" | "VA" | "RETAIL";

/** Urutan grup di checkout (CHK-11). "Saldo Rusydani" menyusul di Batch 07. */
export const PAYMENT_GROUPS: readonly PaymentGroup[] = ["QRIS", "EWALLET", "VA", "RETAIL"];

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
