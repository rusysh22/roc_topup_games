/**
 * Bagian kontrak adapter supplier (10 §2.2) yang dipakai checkout. Kontrak lengkap
 * (listProducts, purchase, getStatus, verifyCallback, getBalance) menyusul di Batch 06.
 */
export interface AccountChecker {
  /** Nama adapter = `Supplier.adapter`. */
  code: string;
  /** Adapter palsu (SANDBOX_FAKE): hasil ditandai di UI dan tidak aktif di production. */
  sandbox: boolean;
  checkAccount(
    game: string,
    account: Record<string, string>,
  ): Promise<{ ok: boolean; nickname?: string }>;
}
