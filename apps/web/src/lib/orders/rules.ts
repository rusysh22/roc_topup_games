/**
 * Aturan murni pesanan yang aman diimpor oleh server, klien, dan unit test.
 */
export type OrderStatusCode =
  | "AWAITING_PAYMENT"
  | "PAID"
  | "PROCESSING"
  | "MANUAL_QUEUE"
  | "ON_HOLD"
  | "SUCCESS"
  | "FAILED"
  | "REFUNDED"
  | "EXPIRED"
  | "CANCELLED";

export const ALLOWED_TRANSITIONS: Record<OrderStatusCode, readonly OrderStatusCode[]> = {
  AWAITING_PAYMENT: ["PAID", "ON_HOLD", "EXPIRED", "CANCELLED"],
  PAID: ["PROCESSING", "MANUAL_QUEUE", "ON_HOLD", "SUCCESS", "FAILED", "REFUNDED"],
  PROCESSING: ["SUCCESS", "FAILED", "MANUAL_QUEUE", "ON_HOLD"],
  MANUAL_QUEUE: ["PROCESSING", "SUCCESS", "FAILED", "ON_HOLD", "REFUNDED"],
  ON_HOLD: ["PAID", "PROCESSING", "MANUAL_QUEUE", "SUCCESS", "FAILED", "REFUNDED", "CANCELLED"],
  FAILED: ["REFUNDED", "PROCESSING", "MANUAL_QUEUE", "SUCCESS"],
  // Hanya lewat pengajuan refund yang disetujui (D-068).
  SUCCESS: ["REFUNDED"],
  REFUNDED: [],
  EXPIRED: [],
  CANCELLED: [],
};

export const RETRY_DELAYS_MS = [30_000, 120_000, 600_000] as const;
export const CHECK_STATUS_DELAYS_MS = [120_000, 300_000, 900_000, 1_800_000] as const;

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 6) return "••••";
  return `${clean.slice(0, 4)}•••${clean.slice(-4)}`;
}
