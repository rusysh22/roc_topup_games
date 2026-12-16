import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

import { Client } from "pg";

/**
 * Siapkan schema `rd_test`: hapus total lalu jalankan semua migrasi ke dalamnya.
 * Data tes tidak pernah menyentuh schema `public` (data dev).
 */
const SCHEMA = "rd_test";

export default async function setup() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const url = process.env.DATABASE_URL;
  if (!url)
    throw new Error("DATABASE_URL belum diisi — tes integrasi butuh Postgres (lihat .env.example)");

  const client = new Client({ connectionString: url });
  await client.connect();
  await client.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
  await client.query(`CREATE SCHEMA ${SCHEMA}`);
  await client.end();

  const testUrl = new URL(url);
  testUrl.searchParams.set("schema", SCHEMA);
  // Jalankan CLI Prisma langsung lewat Node (tanpa shell/npx → lintas OS, tanpa DEP0190).
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    stdio: "pipe",
  });

  // `prisma dev` (PGlite) berbagi SATU sesi untuk semua koneksi (D-016): `search_path = rd_test`
  // yang dipasang tes tertinggal dan membuat `db:deploy` berikutnya mendarat di rd_test, bukan
  // public. Kembalikan setelah tes selesai. Di Postgres biasa (CI) ini tidak berefek.
  return async function teardown() {
    const c = new Client({ connectionString: url });
    await c.connect();
    await c.query("SET search_path TO public");
    await c.end();
  };
}
