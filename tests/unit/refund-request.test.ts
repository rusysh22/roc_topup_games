import { describe, expect, it } from "vitest";

import {
  canRequestRefund,
  maskPayoutNumber,
  refundDeadline,
  refundReasonsFor,
} from "../../apps/web/src/lib/orders/refund";
import type { OrderStatusCode } from "../../apps/web/src/lib/orders/rules";

const now = new Date("2026-12-30T10:00:00Z");
const ago = (hours: number) => new Date(now.getTime() - hours * 3600_000);
const order = (status: OrderStatusCode, completedAt: Date | null = null) => ({
  status,
  paidAt: ago(100),
  completedAt,
  total: 25_000n,
});

describe("syarat pengajuan refund (D-068)", () => {
  it("pesanan selesai: sampai 3 hari, tepat di batas masih boleh", () => {
    expect(canRequestRefund(order("SUCCESS", ago(1)), now)).toBe(true);
    expect(canRequestRefund(order("SUCCESS", ago(72)), now)).toBe(true);
    expect(canRequestRefund(order("SUCCESS", ago(72.01)), now)).toBe(false);
    expect(refundDeadline(order("SUCCESS", ago(72)))).toEqual(now);
  });

  it("gagal & antrean manual boleh; sedang dikirim, ditahan, atau sudah refund tidak", () => {
    expect(canRequestRefund(order("FAILED"), now)).toBe(true);
    expect(canRequestRefund(order("MANUAL_QUEUE"), now)).toBe(true);
    for (const s of ["PAID", "PROCESSING", "ON_HOLD", "REFUNDED", "EXPIRED"] as const) {
      expect(canRequestRefund(order(s), now)).toBe(false);
    }
  });

  it("tidak pernah dibayar, gratis, atau selesai tanpa catatan waktu → tidak bisa", () => {
    expect(canRequestRefund({ ...order("FAILED"), paidAt: null }, now)).toBe(false);
    expect(canRequestRefund({ ...order("FAILED"), total: 0n }, now)).toBe(false);
    expect(canRequestRefund(order("SUCCESS", null), now)).toBe(false);
  });

  it("alasan mengikuti status pesanan & nomor rekening disamarkan", () => {
    expect(refundReasonsFor("SUCCESS")).toContain("PARTIAL");
    expect(refundReasonsFor("MANUAL_QUEUE")).not.toContain("NOT_RECEIVED");
    expect(refundReasonsFor("PROCESSING")).toEqual([]);
    expect(maskPayoutNumber("1234567890")).toBe("••••7890");
    expect(maskPayoutNumber("1234")).toBe("••••");
  });
});
