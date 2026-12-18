import type { PaymentGroup } from "@/generated/prisma/enums";

/**
 * Kontrak adapter payment gateway — 10_PAYMENT_FULFILLMENT.md §1.2.
 * Setiap penyedia (Xendit, Midtrans, SANDBOX_FAKE) mengimplementasikan kontrak ini
 * sehingga domain order tidak bergantung pada bentuk API penyedia.
 */
export type ChargeInput = {
  orderId: string;
  invoice: string;
  amount: bigint;
  methodCode: string;
  methodGroup: PaymentGroup;
  expiresAt: Date;
  customer: { phone: string; email?: string; name?: string };
};

export type ChargeResult = {
  gatewayRef: string;
  qrString?: string;
  vaNumber?: string;
  payCode?: string;
  deeplink?: string;
  expiresAt: Date;
  /** Ringkasan payload aman (tanpa rahasia) untuk audit internal. */
  payload?: Record<string, string | number | boolean | null>;
};

export type GatewayStatusResult = {
  status: "PENDING" | "PAID" | "EXPIRED" | "FAILED";
  paidAmount?: bigint;
  paidAt?: Date;
};

export type VerifiedWebhookEvent = {
  eventId: string;
  gatewayRef: string;
  status: "PAID" | "EXPIRED" | "FAILED";
  paidAmount: bigint;
  paidAt: Date;
  rawSummary: Record<string, string | number | boolean | null>;
};

export interface PaymentGateway {
  readonly code: string;
  readonly sandbox: boolean;
  createCharge(input: ChargeInput): Promise<ChargeResult>;
  getStatus(gatewayRef: string): Promise<GatewayStatusResult>;
  /** `null` = signature tidak valid / payload rusak → balas 401. */
  verifyWebhook(rawBody: Buffer, headers: Headers): Promise<VerifiedWebhookEvent | null>;
}
