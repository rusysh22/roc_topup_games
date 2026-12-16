/**
 * Kunci Better Auth (tanda tangan cookie + enkripsi rahasia 2FA). Satu sumber untuk server
 * (`server/auth.ts`) dan seed dev (`prisma/seed-dev.ts`), agar rahasia 2FA hasil seed bisa
 * didekripsi aplikasi. Production WAJIB `BETTER_AUTH_SECRET` ≥ 32 karakter.
 *
 * Pengecualian: fase `next build` (NODE_ENV=production) memuat modul ini saat mengumpulkan
 * data halaman, tetapi tidak menandatangani atau mendekripsi apa pun. Saat runtime modul dimuat
 * ulang dengan env asli, jadi server production tanpa kunci tetap gagal jujur.
 */
const DEV_AUTH_SECRET = "rd-dev-only-better-auth-secret-not-for-production";
const BUILD_PHASE = "phase-production-build";

export function resolveAuthSecret(env: NodeJS.ProcessEnv = process.env): string {
  const value = env.BETTER_AUTH_SECRET;
  if (value && value.length >= 32) return value;
  if (env.NODE_ENV === "production" && env.NEXT_PHASE !== BUILD_PHASE) {
    throw new Error("BETTER_AUTH_SECRET wajib diisi (≥ 32 karakter) di production");
  }
  return DEV_AUTH_SECRET;
}
