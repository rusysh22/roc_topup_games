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
  ON_HOLD: ["PAID", "PROCESSING", "MANUAL_QUEUE", "FAILED", "REFUNDED", "CANCELLED"],
  FAILED: ["REFUNDED", "PROCESSING", "MANUAL_QUEUE"],
  SUCCESS: [],
  REFUNDED: [],
  EXPIRED: [],
  CANCELLED: [],
};

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 6) return "••••";
  return `${clean.slice(0, 4)}•••${clean.slice(-4)}`;
}
