import type { OrderStatusCode } from "./rules";

/**
 * Aturan murni pengajuan refund (D-068), aman diimpor server, klien, dan unit test.
 */
export const REFUND_WINDOW_DAYS = 3;
export const REFUND_NOTE_MAX = 500;

export type RefundReasonCode = "NOT_RECEIVED" | "PARTIAL" | "WRONG_ID" | "TOO_LONG" | "OTHER";
export type RefundStatusCode = "REQUESTED" | "REVIEWING" | "APPROVED" | "REFUNDED" | "REJECTED";

/** Pengajuan yang masih menunggu toko. */
export const OPEN_REFUND_STATUSES = ["REQUESTED", "REVIEWING", "APPROVED"] as const;

const REASONS: Partial<Record<OrderStatusCode, readonly RefundReasonCode[]>> = {
  SUCCESS: ["NOT_RECEIVED", "PARTIAL", "WRONG_ID", "OTHER"],
  MANUAL_QUEUE: ["TOO_LONG", "WRONG_ID", "OTHER"],
  FAILED: ["NOT_RECEIVED", "WRONG_ID", "OTHER"],
};

/** Alasan yang masuk akal untuk status pesanan; kosong = status ini tidak bisa diajukan. */
export function refundReasonsFor(status: OrderStatusCode): readonly RefundReasonCode[] {
  return REASONS[status] ?? [];
}

/** Batas akhir pengajuan; `null` = tanpa batas waktu (pesanan belum selesai). */
export function refundDeadline(order: {
  status: OrderStatusCode;
  completedAt: Date | null;
}): Date | null {
  if (order.status !== "SUCCESS" || !order.completedAt) return null;
  return new Date(order.completedAt.getTime() + REFUND_WINDOW_DAYS * 86_400_000);
}

/**
 * Boleh diajukan bila sudah dibayar dan: gagal, masih di antrean manual, atau selesai paling
 * lama 3 hari. Pesanan yang sedang dikirim atau ditahan ditangani dulu oleh sistem / CS.
 */
export function canRequestRefund(
  order: {
    status: OrderStatusCode;
    paidAt: Date | null;
    completedAt: Date | null;
    total: bigint;
  },
  now = new Date(),
): boolean {
  if (!order.paidAt || order.total <= 0n) return false;
  if (refundReasonsFor(order.status).length === 0) return false;
  if (order.status !== "SUCCESS") return true;
  const deadline = refundDeadline(order);
  return deadline !== null && now <= deadline;
}

/** Nomor rekening / e-wallet: hanya 4 angka terakhir yang terlihat. */
export function maskPayoutNumber(value: string): string {
  const v = value.trim();
  if (!v) return "";
  return v.length <= 4 ? "••••" : `••••${v.slice(-4)}`;
}
