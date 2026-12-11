import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "prisma/config";

/**
 * Prisma 7 memakai `prisma.config.ts` sebagai sumber konfigurasi CLI dan TIDAK
 * memuat `.env` otomatis. Kita muat sendiri (bila ada) sebelum membaca env.
 * Referensi: core_docs/05_ARCHITECTURE.md §3, §6.
 */
const root = dirname(fileURLToPath(import.meta.url));
const envFile = join(root, ".env");
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

/**
 * `prisma generate` tidak menghubungi DB, jadi URL placeholder ini cukup untuk
 * membangkitkan client tanpa Postgres. `migrate`/`studio` tetap butuh
 * `DATABASE_URL` yang benar dan akan gagal koneksi bila tidak diisi.
 */
const PLACEHOLDER_URL = "postgresql://rd:rd_dev_password@127.0.0.1:5432/rd_dev?schema=public";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? PLACEHOLDER_URL,
  },
});
