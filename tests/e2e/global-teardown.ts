import { existsSync } from "node:fs";

import { Client } from "pg";

/**
 * Bersihkan jejak E2E di DB dev: game "Uji Game …" yang dibuat tes CMS diarsipkan
 * (ARCHIVED → hilang dari toko, riwayat audit tetap utuh). Tidak menghapus apa pun.
 */
export default async function teardown() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const url = process.env.DATABASE_URL;
  if (!url) return;
  // Schema WAJIB eksplisit: di `prisma dev`/PGlite semua koneksi berbagi satu sesi, jadi
  // `search_path` bisa tertinggal dari tes integrasi (rd_test). SQL Prisma selalu terkualifikasi.
  const schema = new URL(url).searchParams.get("schema") ?? "public";
  if (!/^[a-z_][a-z0-9_]*$/.test(schema)) return;
  const client = new Client({ connectionString: url });
  try {
    await client.connect();
    await client.query(
      `UPDATE "${schema}"."Game" SET status = 'ARCHIVED' WHERE slug LIKE 'uji-%' AND "nameId" LIKE 'Uji Game %' AND status <> 'ARCHIVED'`,
    );
  } catch (error) {
    console.warn("[e2e teardown] gagal mengarsipkan data uji:", error);
  } finally {
    await client.end().catch(() => {});
  }
}
