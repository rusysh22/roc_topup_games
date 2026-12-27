/**
 * Harga jual — 02_PRD §7 (harga), D-015. Fungsi murni, semua uang bigint Rupiah.
 *
 *  MANUAL : harga per tier diisi admin.
 *  MARKUP : harga = bulatkanKeAtas(modal + modal × markupBp / 10000 + markupFlat, roundTo).
 *  Guard rugi: harga tier mana pun < modal → tidak boleh dijual (SKU nonaktif + alert).
 */

/** Urut dari termahal ke termurah (D-049, mengikuti level sistem lama MapleCGG). */
export const TIERS = ["PUBLIC", "MEMBER", "SILVER", "GOLD", "PRO"] as const;
export type Tier = (typeof TIERS)[number];

export function isTier(value: unknown): value is Tier {
  return (TIERS as readonly unknown[]).includes(value);
}

/** Markup bawaan (basis poin) saat SKU baru dibuat. */
export const DEFAULT_MARKUP_BP: Record<Tier, number> = {
  PUBLIC: 800,
  MEMBER: 600,
  SILVER: 500,
  GOLD: 400,
  PRO: 300,
};
export type Mode = "MANUAL" | "MARKUP";

export const ROUND_OPTIONS = [1, 100, 500, 1000] as const;

export type TierPriceInput = {
  tier: Tier;
  /** Dipakai di mode MANUAL. */
  price: bigint;
  markupBp: number;
  markupFlat: bigint;
};

/** Bulatkan ke atas ke kelipatan `step` (step ≥ 1). */
export function roundUp(amount: bigint, step: number): bigint {
  if (step < 1 || !Number.isInteger(step)) throw new Error(`roundTo tidak valid: ${step}`);
  const s = BigInt(step);
  if (amount <= 0n) return 0n;
  return ((amount + s - 1n) / s) * s;
}

/**
 * Markup dari modal. Perkalian persen dibulatkan ke atas ke Rupiah (tidak pernah menjual
 * di bawah markup yang diminta), lalu dibulatkan ke kelipatan `roundTo`.
 */
export function markupPrice(
  cost: bigint,
  markupBp: number,
  markupFlat: bigint,
  roundTo: number,
): bigint {
  if (cost < 0n) throw new Error("Modal tidak boleh negatif");
  if (!Number.isInteger(markupBp) || markupBp < 0) throw new Error("Markup persen tidak valid");
  if (markupFlat < 0n) throw new Error("Markup nominal tidak boleh negatif");
  const pct = (cost * BigInt(markupBp) + 9_999n) / 10_000n;
  return roundUp(cost + pct + markupFlat, roundTo);
}

/** Harga final per tier sesuai mode. */
export function resolveTierPrices(input: {
  mode: Mode;
  cost: bigint | null;
  roundTo: number;
  tiers: readonly TierPriceInput[];
}): Record<Tier, bigint> {
  const out = {} as Record<Tier, bigint>;
  for (const tier of TIERS) {
    const row = input.tiers.find((t) => t.tier === tier);
    if (!row) throw new Error(`Harga tier ${tier} belum diisi`);
    if (input.mode === "MANUAL") {
      out[tier] = row.price;
    } else {
      if (input.cost === null) throw new PricingError("NO_COST", tier);
      out[tier] = markupPrice(input.cost, row.markupBp, row.markupFlat, input.roundTo);
    }
  }
  return out;
}

export class PricingError extends Error {
  constructor(
    readonly code: "NO_COST" | "BELOW_COST" | "TIER_ORDER" | "NON_POSITIVE",
    readonly tier?: Tier,
  ) {
    super(`${code}${tier ? ` (${tier})` : ""}`);
  }
}

/**
 * Validasi harga sebelum disimpan:
 *  - semua harga > 0
 *  - guard rugi: harga ≥ modal (bila modal diketahui)
 *  - urutan wajar: Pro ≤ Gold ≤ Silver ≤ Member ≤ Publik (tier lebih tinggi tidak boleh lebih mahal)
 * Mengembalikan daftar masalah (kosong = valid).
 */
export function validatePrices(prices: Record<Tier, bigint>, cost: bigint | null): PricingError[] {
  const issues: PricingError[] = [];
  for (const tier of TIERS) {
    if (prices[tier] <= 0n) issues.push(new PricingError("NON_POSITIVE", tier));
    else if (cost !== null && prices[tier] < cost)
      issues.push(new PricingError("BELOW_COST", tier));
  }
  TIERS.forEach((tier, i) => {
    const above = TIERS[i - 1];
    if (above && prices[tier] > prices[above]) issues.push(new PricingError("TIER_ORDER", tier));
  });
  return issues;
}

/**
 * Guard rugi saat modal berubah (sinkron supplier, Batch 06): bila modal baru melebihi
 * harga tier mana pun, SKU harus dinonaktifkan. Mengembalikan tier yang rugi.
 */
export function lossTiers(prices: Record<Tier, bigint>, newCost: bigint): Tier[] {
  return TIERS.filter((tier) => prices[tier] < newCost);
}
