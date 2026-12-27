import { describe, expect, it } from "vitest";

import {
  lossTiers,
  markupPrice,
  resolveTierPrices,
  roundUp,
  validatePrices,
  type TierPriceInput,
} from "../../apps/web/src/server/catalog/pricing";

const tiers = (
  p: [bigint, bigint, bigint],
  bp: [number, number, number] = [0, 0, 0],
): TierPriceInput[] => [
  { tier: "PUBLIC", price: p[0], markupBp: bp[0], markupFlat: 0n },
  { tier: "MEMBER", price: p[1], markupBp: bp[1], markupFlat: 0n },
  { tier: "SILVER", price: p[1], markupBp: bp[1], markupFlat: 0n },
  { tier: "GOLD", price: p[1], markupBp: bp[1], markupFlat: 0n },
  { tier: "PRO", price: p[2], markupBp: bp[2], markupFlat: 0n },
];

describe("roundUp", () => {
  it("membulatkan ke atas ke kelipatan", () => {
    expect(roundUp(23_501n, 100)).toBe(23_600n);
    expect(roundUp(23_500n, 100)).toBe(23_500n);
    expect(roundUp(23_501n, 500)).toBe(24_000n);
    expect(roundUp(23_501n, 1)).toBe(23_501n);
    expect(roundUp(0n, 100)).toBe(0n);
  });

  it("menolak langkah tidak valid", () => {
    expect(() => roundUp(100n, 0)).toThrow();
    expect(() => roundUp(100n, 1.5)).toThrow();
  });
});

describe("markupPrice", () => {
  it("modal + persen (basis poin) + nominal, lalu dibulatkan", () => {
    // 21.900 × 7,5% = 1.642,5 → 1.643; 21.900 + 1.643 + 200 = 23.743 → 23.800
    expect(markupPrice(21_900n, 750, 200n, 100)).toBe(23_800n);
  });

  it("persen pecahan Rupiah dibulatkan ke atas (tidak pernah kurang dari markup)", () => {
    expect(markupPrice(1_001n, 1, 0n, 1)).toBe(1_002n);
  });

  it("nominal besar tetap tepat (bigint)", () => {
    expect(markupPrice(9_000_000_000_000_000n, 1000, 0n, 1)).toBe(9_900_000_000_000_000n);
  });

  it("menolak input negatif", () => {
    expect(() => markupPrice(-1n, 0, 0n, 1)).toThrow();
    expect(() => markupPrice(1n, -5, 0n, 1)).toThrow();
  });
});

describe("resolveTierPrices", () => {
  it("MANUAL memakai harga isian", () => {
    expect(
      resolveTierPrices({
        mode: "MANUAL",
        cost: null,
        roundTo: 100,
        tiers: tiers([25_000n, 24_000n, 23_000n]),
      }),
    ).toEqual({ PUBLIC: 25_000n, MEMBER: 24_000n, SILVER: 24_000n, GOLD: 24_000n, PRO: 23_000n });
  });

  it("MARKUP menghitung per tier dari modal", () => {
    expect(
      resolveTierPrices({
        mode: "MARKUP",
        cost: 20_000n,
        roundTo: 100,
        tiers: tiers([0n, 0n, 0n], [1000, 600, 300]),
      }),
    ).toEqual({ PUBLIC: 22_000n, MEMBER: 21_200n, SILVER: 21_200n, GOLD: 21_200n, PRO: 20_600n });
  });

  it("MARKUP tanpa modal ditolak", () => {
    expect(() =>
      resolveTierPrices({
        mode: "MARKUP",
        cost: null,
        roundTo: 100,
        tiers: tiers([0n, 0n, 0n], [1000, 0, 0]),
      }),
    ).toThrow(/NO_COST/);
  });
});

describe("validatePrices — guard rugi & urutan tier", () => {
  it("valid bila semua ≥ modal dan Pro ≤ Gold ≤ Silver ≤ Member ≤ Publik", () => {
    expect(
      validatePrices(
        { PUBLIC: 25_000n, MEMBER: 24_000n, SILVER: 24_000n, GOLD: 24_000n, PRO: 23_000n },
        22_000n,
      ),
    ).toEqual([]);
  });

  it("harga di bawah modal ditolak per tier", () => {
    const issues = validatePrices(
      { PUBLIC: 25_000n, MEMBER: 24_000n, SILVER: 24_000n, GOLD: 24_000n, PRO: 21_000n },
      22_000n,
    );
    expect(issues.map((i) => `${i.code}:${i.tier}`)).toEqual(["BELOW_COST:PRO"]);
  });

  it("tier lebih tinggi lebih mahal ditolak", () => {
    const issues = validatePrices(
      { PUBLIC: 25_000n, MEMBER: 26_000n, SILVER: 26_000n, GOLD: 26_000n, PRO: 23_000n },
      null,
    );
    expect(issues.map((i) => `${i.code}:${i.tier}`)).toEqual(["TIER_ORDER:MEMBER"]);
  });

  it("Silver & Gold ikut urutan tier", () => {
    const issues = validatePrices(
      { PUBLIC: 25_000n, MEMBER: 24_000n, SILVER: 23_500n, GOLD: 23_800n, PRO: 23_000n },
      null,
    );
    expect(issues.map((i) => `${i.code}:${i.tier}`)).toEqual(["TIER_ORDER:GOLD"]);
  });

  it("harga nol ditolak", () => {
    expect(
      validatePrices({ PUBLIC: 0n, MEMBER: 0n, SILVER: 0n, GOLD: 0n, PRO: 0n }, null).map(
        (i) => i.code,
      ),
    ).toContain("NON_POSITIVE");
  });
});

describe("lossTiers", () => {
  it("mendeteksi tier yang rugi saat modal naik", () => {
    expect(
      lossTiers(
        { PUBLIC: 25_000n, MEMBER: 24_000n, SILVER: 24_000n, GOLD: 24_000n, PRO: 23_000n },
        23_500n,
      ),
    ).toEqual(["PRO"]);
    expect(
      lossTiers(
        { PUBLIC: 25_000n, MEMBER: 24_000n, SILVER: 24_000n, GOLD: 24_000n, PRO: 23_000n },
        20_000n,
      ),
    ).toEqual([]);
  });
});
