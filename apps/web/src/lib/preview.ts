/**
 * Pratinjau dashboard akun dengan data DEMO (D-015). Aktif di development; di production
 * hanya bila `RD_ACCOUNT_PREVIEW=1` (mis. staging demo untuk klien). Setelah Batch 04,
 * `/account` memakai sesi asli dan flag ini dihapus.
 */
export function accountPreviewEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.RD_ACCOUNT_PREVIEW === "1";
}
