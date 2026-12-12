import { describe, expect, it } from "vitest";

import {
  DEMO_ORDERS,
  balanceHistory,
  currentBalance,
  currentPoints,
  pointHistory,
} from "../../apps/web/src/fixtures/account";
import { isWeakPin, validatePin } from "../../apps/web/src/lib/pin";

describe("validatePin", () => {
  it("menolak PIN bukan 6 digit angka", () => {
    expect(validatePin("12345", "12345")).toBe("format");
    expect(validatePin("12a456", "12a456")).toBe("format");
    expect(validatePin("1234567", "1234567")).toBe("format");
  });

  it("menolak PIN mudah ditebak", () => {
    expect(isWeakPin("000000")).toBe(true);
    expect(isWeakPin("123456")).toBe(true);
    expect(isWeakPin("987654")).toBe(true);
    expect(isWeakPin("482915")).toBe(false);
    expect(validatePin("111111", "111111")).toBe("weak");
  });

  it("mewajibkan konfirmasi sama", () => {
    expect(validatePin("482915", "482916")).toBe("match");
    expect(validatePin("482915", "482915")).toBeNull();
  });
});

describe("data demo akun konsisten", () => {
  it("saldo berjalan berakhir di saldo saat ini dan uang tetap bigint", () => {
    const rows = balanceHistory();
    expect(rows[0]?.balanceAfter).toBe(currentBalance());
    for (const row of rows) {
      expect(typeof row.amount).toBe("bigint");
      expect(row.balanceAfter >= 0n).toBe(true);
    }
  });

  it("poin berjalan tidak pernah negatif", () => {
    let running = 0;
    for (const entry of [...pointHistory()].reverse()) {
      running += entry.points;
      expect(running).toBeGreaterThanOrEqual(0);
    }
    expect(running).toBe(currentPoints());
  });

  it("pesanan terurut terbaru di atas dengan invoice unik", () => {
    const times = DEMO_ORDERS.map((o) => o.createdAt.getTime());
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    expect(new Set(DEMO_ORDERS.map((o) => o.invoice)).size).toBe(DEMO_ORDERS.length);
  });
});
