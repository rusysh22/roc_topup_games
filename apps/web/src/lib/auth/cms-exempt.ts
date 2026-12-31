/**
 * SEMENTARA (akun uji klien): email di `CMS_2FA_EXEMPT_EMAILS` (dipisah koma) masuk CMS tanpa 2FA.
 * Kosong/tidak diset = semua pengguna CMS wajib 2FA seperti biasa.
 */
export function cms2faExempt(email: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const list = (env.CMS_2FA_EXEMPT_EMAILS ?? "").split(",").map((v) => v.trim().toLowerCase());
  return list.filter(Boolean).includes(email.trim().toLowerCase());
}
