import { describe, expect, it } from "vitest";

import { activeEffect, isStoreEffect } from "../../apps/web/src/lib/store-effects";

describe("efek musiman toko (D-048)", () => {
  it("hanya nilai yang dikenal", () => {
    expect(isStoreEffect("christmas")).toBe(true);
    expect(isStoreEffect("halloween")).toBe(false);
    expect(isStoreEffect(1)).toBe(false);
  });

  it("mati otomatis setelah akhir hari WIB tanggal batas", () => {
    // 31 Des 23:00 WIB = 16:00 UTC → masih aktif.
    expect(activeEffect("christmas", "2026-12-31", new Date("2026-12-31T16:00:00Z"))).toBe(
      "christmas",
    );
    // 1 Jan 00:30 WIB → sudah lewat.
    expect(activeEffect("christmas", "2026-12-31", new Date("2026-12-31T17:30:00Z"))).toBe("none");
    expect(activeEffect("neon", "", new Date("2030-01-01T00:00:00Z"))).toBe("neon");
  });
});
