import { describe, expect, it } from "vitest";

import {
  maxRedeemablePoints,
  PAYMENT_GROUPS,
  pointDiscountAmount,
  pointsForNet,
  quoteMethod,
  quoteMethods,
  type PayMethod,
} from "../../apps/web/src/lib/checkout/totals";

const balanceMethod: PayMethod = {
  code: "BALANCE",
  group: "BALANCE",
  name: { id: "Saldo Maple", en: "Maple Balance" },
  feeFlat: 0n,
  feeBp: 0,
  feePaidBy: "STORE",
  minAmount: 1_000n,
  maxAmount: 0n,
};

const qrisMethod: PayMethod = {
  code: "QRIS",
  group: "QRIS",
  name: { id: "QRIS", en: "QRIS" },
  feeFlat: 0n,
  feeBp: 70,
  feePaidBy: "BUYER",
  minAmount: 1_000n,
  maxAmount: 5_000_000n,
};

describe("wallet & points helpers (Batch 07)", () => {
  it("memulai urutan grup bayar dari BALANCE", () => {
    expect(PAYMENT_GROUPS[0]).toBe("BALANCE");
  });

  it("membatasi penukaran poin maksimal 50% subtotal (default 5000 bp)", () => {
    expect(maxRedeemablePoints(20_000n, 50_000)).toBe(10_000);
    expect(maxRedeemablePoints(20_000n, 3_000)).toBe(3_000);
    expect(maxRedeemablePoints(20_000n, 50_000, 2500, 2)).toBe(2_500);
    expect(maxRedeemablePoints(0n, 500)).toBe(0);
    expect(maxRedeemablePoints(20_000n, 0)).toBe(0);
  });

  it("menghitung potongan poin bigint tanpa float", () => {
    expect(pointDiscountAmount(1_500, 1)).toBe(1_500n);
    expect(pointDiscountAmount(250, 10)).toBe(2_500n);
    expect(pointDiscountAmount(-5, 1)).toBe(0n);
  });

  it("pesanan yang memakai poin tidak mendapat poin (D-073)", () => {
    expect(pointsForNet(28_000n, 200, 1, 0)).toBe(560);
    expect(pointsForNet(27_000n, 200, 1, 1_000)).toBe(0);
  });

  it("mengutip BALANCE tanpa biaya dan memilih BALANCE termurah pada net subtotal", () => {
    const netSubtotal = 20_000n - pointDiscountAmount(5_000, 1);
    const balQuote = quoteMethod(balanceMethod, netSubtotal);
    expect(balQuote.fee).toBe(0n);
    expect(balQuote.total).toBe(15_000n);
    expect(balQuote.blocked).toBeNull();

    const { cheapest, quotes } = quoteMethods([qrisMethod, balanceMethod], netSubtotal);
    expect(cheapest).toBe("BALANCE");
    expect(quotes.QRIS?.total).toBeGreaterThan(balQuote.total);
  });
});
