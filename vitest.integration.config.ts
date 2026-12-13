import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/**
 * Tes integrasi (11 §1): layanan server terhadap Postgres sungguhan.
 * Memakai schema terpisah `rd_test` (bukan database terpisah) karena `prisma dev`/PGlite
 * hanya punya satu database fisik. Schema di-reset & dimigrasi ulang tiap run (globalSetup).
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./apps/web/src", import.meta.url)),
      // `server-only` hanya bermakna di bundler Next; di Node tes cukup modul kosong.
      "server-only": fileURLToPath(
        new URL("./tests/integration/server-only-stub.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    globalSetup: ["tests/integration/global-setup.ts"],
    // Satu koneksi DB (PGlite) → jalankan berkas berurutan.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
    env: { DATABASE_SCHEMA: "rd_test", DATABASE_POOL_MAX: "1" },
  },
});
