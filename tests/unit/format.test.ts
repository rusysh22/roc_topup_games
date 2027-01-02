import { describe, expect, it } from "vitest";

import {
  formatDateTimeShortWib,
  formatDateWib,
  discountPercent,
  formatInteger,
  formatSoldCount,
  formatMoney,
  formatScaled,
  splitDuration,
} from "../../apps/web/src/lib/format";

describe("formatMoney — I18N-04", () => {
  it("id: Rp dengan titik ribuan", () => {
    expect(formatMoney(12500n, "id")).toBe("Rp 12.500");
    expect(formatMoney(1248310n, "id")).toBe("Rp 1.248.310");
  });

  it("en: Rp dengan koma ribuan", () => {
    expect(formatMoney(12500n, "en")).toBe("Rp 12,500");
  });

  it("nol, ratusan, dan negatif", () => {
    expect(formatMoney(0n, "id")).toBe("Rp 0");
    expect(formatMoney(240n, "id")).toBe("Rp 240");
    expect(formatMoney(-2000n, "id")).toBe("−Rp 2.000");
  });

  it("nominal di luar batas aman number tetap tepat (bigint)", () => {
    expect(formatMoney(9007199254740993n, "id")).toBe("Rp 9.007.199.254.740.993");
  });
});

describe("formatInteger & formatScaled", () => {
  it("mengelompokkan ribuan", () => {
    expect(formatInteger(18204, "id")).toBe("18.204");
    expect(formatInteger(18204, "en")).toBe("18,204");
    expect(formatInteger(999, "id")).toBe("999");
  });

  it("rating berskala tanpa float", () => {
    expect(formatScaled(49, 1, "id")).toBe("4,9");
    expect(formatScaled(49, 1, "en")).toBe("4.9");
    expect(formatScaled(50, 1, "id")).toBe("5,0");
  });
});

describe("formatSoldCount", () => {
  it("angka asli di bawah 1.000, lalu ringkas dan dibulatkan ke bawah", () => {
    expect(formatSoldCount(126)).toBe("126");
    expect(formatSoldCount(999)).toBe("999");
    expect(formatSoldCount(1_000)).toBe("1k+");
    expect(formatSoldCount(1_999)).toBe("1k+");
    expect(formatSoldCount(11_000)).toBe("11k+");
    expect(formatSoldCount(45_000)).toBe("45k+");
    expect(formatSoldCount(999_999)).toBe("999k+");
    expect(formatSoldCount(1_000_000)).toBe("1M+");
  });
});

describe("discountPercent", () => {
  it("dibulatkan ke bawah, tidak pernah negatif", () => {
    expect(discountPercent(39900n, 47000n)).toBe(15);
    expect(discountPercent(23590n, 25300n)).toBe(6);
    expect(discountPercent(50000n, 40000n)).toBe(0);
    expect(discountPercent(100n, 0n)).toBe(0);
  });
});

describe("splitDuration", () => {
  it("HH MM SS dua digit", () => {
    expect(splitDuration(2 * 3600 + 14 * 60 + 9)).toEqual(["02", "14", "09"]);
    expect(splitDuration(0)).toEqual(["00", "00", "00"]);
    expect(splitDuration(-5)).toEqual(["00", "00", "00"]);
  });
});

describe("formatDateWib & formatDateTimeShortWib", () => {
  it("memakai zona WIB (UTC+7), termasuk saat tanggal UTC berbeda", () => {
    const lateUtc = new Date("2026-12-31T18:30:00Z"); // 1 Jan 2027 01:30 WIB
    expect(formatDateWib(lateUtc, "id")).toBe("1 Jan 2027");
    expect(formatDateTimeShortWib(lateUtc, "id")).toBe("1 Jan 2027, 01:30");
  });

  it("nama bulan sesuai bahasa", () => {
    const date = new Date("2026-12-11T10:53:00Z");
    expect(formatDateTimeShortWib(date, "id")).toBe("11 Des 2026, 17:53");
    expect(formatDateTimeShortWib(date, "en")).toBe("11 Dec 2026, 17:53");
    expect(formatDateWib(new Date("2026-08-05T00:00:00Z"), "id")).toBe("5 Agu 2026");
  });
});
