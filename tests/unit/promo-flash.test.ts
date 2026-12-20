import { describe, expect, it } from "vitest";

import { computePromoDiscount } from "../../apps/web/src/lib/checkout/totals";

describe("computePromoDiscount", () => {
  it("menghitung diskon FLAT dan tidak melebihi subtotal", () => {
    expect(computePromoDiscount({ type: "FLAT", value: 5_000n, maxDiscount: 0n }, 25_000n)).toBe(
      5_000n,
    );
    expect(computePromoDiscount({ type: "FLAT", value: 50_000n, maxDiscount: 0n }, 25_000n)).toBe(
      25_000n,
    );
  });

  it("menghitung diskon PERCENT (bp) dengan pembulatan ke bawah dan batas maxDiscount", () => {
    // 10% (1000 bp) dari 21.900 = 2.190
    expect(
      computePromoDiscount({ type: "PERCENT", value: 1000n, maxDiscount: 5_000n }, 21_900n),
    ).toBe(2_190n);
    // 10% dari 100.000 = 10.000 -> dibatasi maxDiscount 5.000
    expect(
      computePromoDiscount({ type: "PERCENT", value: 1000n, maxDiscount: 5_000n }, 100_000n),
    ).toBe(5_000n);
    // Tanpa batas maxDiscount (0n)
    expect(computePromoDiscount({ type: "PERCENT", value: 1500n, maxDiscount: 0n }, 100_000n)).toBe(
      15_000n,
    );
  });

  it("mengembalikan 0n untuk subtotal <= 0n", () => {
    expect(computePromoDiscount({ type: "FLAT", value: 1000n, maxDiscount: 0n }, 0n)).toBe(0n);
  });
});
