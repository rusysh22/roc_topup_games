import { describe, expect, it } from "vitest";

import { limitGameId, limitWeekStart } from "../../apps/web/src/lib/orders/weekly-limit";
import { waLink } from "../../apps/web/src/lib/wa";

describe("batas beli mingguan (D-056)", () => {
  it.each([
    // Minggu 27 Des 2026 00.00 WIB = 26 Des 17.00 UTC.
    ["Sabtu 23.59 WIB masih minggu lalu", "2026-12-26T16:59:59Z", "2026-12-19T17:00:00Z"],
    ["Minggu 00.00 WIB = minggu baru", "2026-12-26T17:00:00Z", "2026-12-26T17:00:00Z"],
    ["Senin", "2026-12-28T05:00:00Z", "2026-12-26T17:00:00Z"],
    ["lintas tahun", "2027-01-01T05:00:00Z", "2026-12-26T17:00:00Z"],
  ])("%s", (_name, now, start) => {
    expect(limitWeekStart(new Date(now))).toEqual(new Date(start));
  });

  it("ID game dibandingkan tanpa zona, nol di depan, spasi, dan huruf besar", () => {
    const a = limitGameId({ userId: "0012345", zoneId: "1" }, "userId");
    expect(a).toBe(limitGameId({ userId: " 12345 ", zoneId: "2" }, "userId"));
    expect(limitGameId({ userId: "AbC" }, "userId")).toBe("abc");
    expect(limitGameId({}, "userId")).toBe("");
    expect(limitGameId({ userId: "1" }, undefined)).toBe("");
  });
});

describe("waLink", () => {
  it("menormalkan nomor dan menyandikan pesan", () => {
    expect(waLink("0812-3456-7890")).toBe("https://wa.me/6281234567890");
    expect(waLink("6281234567890", "a & b")).toBe("https://wa.me/6281234567890?text=a%20%26%20b");
    expect(waLink("")).toBe("");
  });
});
