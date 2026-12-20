/**
 * Kontrak adapter supplier H2H — 10_PAYMENT_FULFILLMENT.md §2.2, Batch 06.
 */
export interface AccountChecker {
  /** Nama adapter = `Supplier.adapter`. */
  readonly code: string;
  /** Adapter palsu (SANDBOX_FAKE): hasil ditandai di UI dan tidak aktif di production. */
  readonly sandbox: boolean;
  checkAccount(
    game: string,
    account: Record<string, string>,
  ): Promise<{ ok: boolean; nickname?: string }>;
}

export type SupplierProduct = {
  supplierCode: string;
  name: string;
  costPrice: bigint;
  available: boolean;
};

export type PurchaseErrorKind = "TEMPORARY" | "FINAL" | "BALANCE" | "INVALID_TARGET";

export type PurchaseInput = {
  /** Referensi unik per percobaan (`<orderLineId>-a<attempt>`), idempoten di supplier. */
  ref: string;
  supplierCode: string;
  account: Record<string, string>;
  costPrice: bigint;
};

export type PurchaseResult = {
  status: "PENDING" | "SUCCESS" | "FAILED";
  supplierRef?: string;
  serial?: string;
  errorKind?: PurchaseErrorKind;
  message?: string;
  /** Ringkasan aman (tanpa rahasia) untuk audit & tampilan detail CMS. */
  rawSummary?: Record<string, string | number | boolean | null>;
};

export type SupplierCallbackEvent = {
  eventId: string;
  ref: string;
  supplierRef?: string;
  status: "SUCCESS" | "FAILED";
  serial?: string;
  errorKind?: PurchaseErrorKind;
  message?: string;
  rawSummary: Record<string, string | number | boolean | null>;
};

export interface SupplierAdapter extends AccountChecker {
  listProducts(): Promise<SupplierProduct[]>;
  purchase(input: PurchaseInput): Promise<PurchaseResult>;
  getStatus(ref: string): Promise<PurchaseResult>;
  verifyCallback(rawBody: Buffer, headers: Headers): Promise<SupplierCallbackEvent | null>;
  getBalance(): Promise<bigint>;
}
