import { describe, expect, it } from "vitest";

import {
  ceilDiv,
  methodFee,
  pointsForNet,
  quoteMethod,
  quoteMethods,
  type PayMethod,
} from "../../apps/web/src/lib/checkout/totals";

const m = (code: string, over: Partial<PayMethod> = {}): PayMethod => ({
  code,
  group: "QRIS",
  name: { id: code, en: code },
  feeFlat: 0n,
  feeBp: 0,
  feePaidBy: "BUYER",
  minAmount: 0n,
  maxAmount: 0n,
  ...over,
});

describe("ceilDiv", () => {
  it("membulatkan ke atas tanpa float", () => {
    expect(ceilDiv(0n, 10_000n)).toBe(0n);
    expect(ceilDiv(1n, 10_000n)).toBe(1n);
    expect(ceilDiv(10_000n, 10_000n)).toBe(1n);
    expect(ceilDiv(10_001n, 10_000n)).toBe(2n);
  });
  it("menolak input tidak valid", () => {
    expect(() => ceilDiv(-1n, 10n)).toThrow(RangeError);
    expect(() => ceilDiv(1n, 0n)).toThrow(RangeError);
  });
});

describe("methodFee", () => {
  it("flat saja (VA Rp4.000)", () => {
    expect(methodFee(m("VA", { feeFlat: 4_000n }), 23_700n)).toBe(4_000n);
  });

  it("bp saja, dibulatkan ke atas (QRIS 0,7%)", () => {
    // 23.700 × 70 / 10.000 = 165,9 → 166
    expect(methodFee(m("QRIS", { feeBp: 70 }), 23_700n)).toBe(166n);
    // pas tanpa sisa: 100.000 × 70 / 10.000 = 700
    expect(methodFee(m("QRIS", { feeBp: 70 }), 100_000n)).toBe(700n);
    // sisa sekecil apa pun tetap naik: 10.001 × 150 / 10.000 = 150,015 → 151
    expect(methodFee(m("DANA", { feeBp: 150 }), 10_001n)).toBe(151n);
  });

  it("campuran flat + bp", () => {
    // 2.500 + ceil(50.000 × 100 / 10.000) = 2.500 + 500
    expect(methodFee(m("X", { feeFlat: 2_500n, feeBp: 100 }), 50_000n)).toBe(3_000n);
  });

  it("biaya ditanggung toko → 0 untuk pembeli", () => {
    expect(methodFee(m("X", { feeFlat: 4_000n, feeBp: 200, feePaidBy: "STORE" }), 99_999n)).toBe(
      0n,
    );
  });

  it("nominal besar tetap presisi (bigint)", () => {
    // 9.007.199.254.740.993 melewati Number.MAX_SAFE_INTEGER
    expect(methodFee(m("X", { feeBp: 1 }), 9_007_199_254_740_993n)).toBe(900_719_925_475n);
  });

  it("menolak subtotal negatif", () => {
    expect(() => methodFee(m("X"), -1n)).toThrow(RangeError);
  });
});

describe("quoteMethod — batas min/maks berlaku pada total", () => {
  const alfa = m("ALFA", { feeFlat: 2_500n, minAmount: 20_000n });

  it("di bawah minimum → diblokir dengan nominal minimum", () => {
    // 17.400 + 2.500 = 19.900 < 20.000
    expect(quoteMethod(alfa, 17_400n)).toEqual({
      code: "ALFA",
      fee: 2_500n,
      total: 19_900n,
      blocked: { kind: "min", amount: 20_000n },
    });
  });

  it("tepat di minimum → boleh", () => {
    expect(quoteMethod(alfa, 17_500n).blocked).toBeNull();
  });

  it("di atas maksimum → diblokir; maxAmount 0 = tanpa batas", () => {
    const capped = m("Q", { maxAmount: 10_000_000n });
    expect(quoteMethod(capped, 10_000_001n).blocked).toEqual({
      kind: "max",
      amount: 10_000_000n,
    });
    expect(quoteMethod(m("Q"), 10_000_000_000n).blocked).toBeNull();
  });
});

describe("quoteMethods — termurah", () => {
  const methods = [
    m("QRIS", { feeBp: 70 }),
    m("DANA", { feeBp: 150 }),
    m("BCA", { feeFlat: 4_000n }),
    m("ALFA", { feeFlat: 2_500n, minAmount: 20_000n }),
  ];

  it("memilih total terkecil", () => {
    const { quotes, cheapest } = quoteMethods(methods, 23_700n);
    expect(quotes.QRIS!.total).toBe(23_866n);
    expect(quotes.DANA!.total).toBe(24_056n);
    expect(quotes.BCA!.total).toBe(27_700n);
    expect(quotes.ALFA!.total).toBe(26_200n);
    expect(cheapest).toBe("QRIS");
  });

  it("flat bisa lebih murah dari persen pada nominal besar", () => {
    // 1.000.000: QRIS 7.000, DANA 15.000, BCA 4.000, ALFA 2.500
    expect(quoteMethods(methods, 1_000_000n).cheapest).toBe("ALFA");
  });

  it("metode yang diblokir tidak bisa jadi termurah", () => {
    const only = [m("ALFA", { feeFlat: 0n, minAmount: 20_000n }), m("BCA", { feeFlat: 4_000n })];
    expect(quoteMethods(only, 10_000n).cheapest).toBe("BCA");
  });

  it("seri → yang tampil lebih dulu", () => {
    expect(quoteMethods([m("A"), m("B")], 50_000n).cheapest).toBe("A");
  });

  it("tanpa nominal terpilih → tanpa kutipan & tanpa termurah", () => {
    expect(quoteMethods(methods, null)).toEqual({ quotes: {}, cheapest: null });
  });
});

describe("pointsForNet", () => {
  it("menghitung poin dari harga bersih, dibulatkan ke bawah", () => {
    expect(pointsForNet(239_500n, 100)).toBe(2395);
    expect(pointsForNet(199n, 100)).toBe(1);
    expect(pointsForNet(100_000n, 100, 10)).toBe(100);
  });
  it("nol bila tarif, harga, atau nilai poin nol", () => {
    expect(pointsForNet(100_000n, 0)).toBe(0);
    expect(pointsForNet(0n, 100)).toBe(0);
    expect(pointsForNet(100_000n, 100, 0)).toBe(0);
  });
});
