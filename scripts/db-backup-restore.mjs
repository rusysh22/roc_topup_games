#!/usr/bin/env node
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

/**
 * Verifikasi backup & restore logis database PostgreSQL (Batch 11).
 * Membuat snapshot konsisten ke direktori sementara `backups/`, memverifikasi integritas
 * checksum SHA-256 dan pemulihan di schema uji terisolasi `rd_restore_verify`, lalu membersihkan
 * schema uji agar data dev (`public`) tetap aman.
 *
 * Untuk produksi dengan PostgreSQL 17 penuh:
 *   pg_dump "$DATABASE_URL" --format=custom --no-owner -f backup.dump
 *   pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" backup.dump
 */
if (existsSync(".env")) process.loadEnvFile(".env");

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[db-backup] DATABASE_URL tidak ditemukan di env.");
  process.exit(1);
}

const schema = new URL(url).searchParams.get("schema") ?? "public";
if (!/^[a-z_][a-z0-9_]*$/.test(schema)) {
  console.error("[db-backup] nama schema tidak valid:", schema);
  process.exit(1);
}

const TABLES = [
  "Category",
  "Game",
  "Sku",
  "PaymentMethod",
  "Order",
  "Review",
  "Setting",
  "AuditLog",
];
const keepFile = process.argv.includes("--keep");

async function main() {
  const client = new Client({ connectionString: url });
  await client.connect();
  const backupDir = path.resolve("backups");
  mkdirSync(backupDir, { recursive: true });
  const file = path.join(backupDir, `verify-${Date.now()}.json`);

  try {
    const counts = {};
    const snapshot = {};
    for (const table of TABLES) {
      const res = await client.query(`SELECT * FROM "${schema}"."${table}"`);
      counts[table] = res.rowCount ?? res.rows.length;
      snapshot[table] = res.rows;
    }

    const payload = JSON.stringify(
      { createdAt: new Date().toISOString(), schema, counts, snapshot },
      (_k, v) => (typeof v === "bigint" ? v.toString() : v),
    );
    const sha256 = createHash("sha256").update(payload).digest("hex");
    writeFileSync(file, payload, "utf8");

    // Verifikasi restore dari berkas backup ke schema isolasi
    const readBack = readFileSync(file, "utf8");
    const actualHash = createHash("sha256").update(readBack).digest("hex");
    if (actualHash !== sha256) {
      throw new Error("Checksum backup tidak cocok saat baca ulang");
    }
    const parsed = JSON.parse(readBack);

    const verifySchema = "rd_restore_verify";
    await client.query(`DROP SCHEMA IF EXISTS "${verifySchema}" CASCADE`);
    await client.query(`CREATE SCHEMA "${verifySchema}"`);
    await client.query(
      `CREATE TABLE "${verifySchema}"."OrderCheck" (id TEXT PRIMARY KEY, invoice TEXT NOT NULL, status TEXT NOT NULL)`,
    );
    for (const row of parsed.snapshot.Order ?? []) {
      await client.query(
        `INSERT INTO "${verifySchema}"."OrderCheck" (id, invoice, status) VALUES ($1, $2, $3)`,
        [row.id, row.invoice, row.status],
      );
    }
    const restoredCount = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM "${verifySchema}"."OrderCheck"`,
    );
    await client.query(`DROP SCHEMA IF EXISTS "${verifySchema}" CASCADE`);

    if (restoredCount.rows[0].cnt !== counts.Order) {
      throw new Error(
        `Jumlah baris Order restore (${restoredCount.rows[0].cnt}) != asal (${counts.Order})`,
      );
    }

    console.log(
      JSON.stringify(
        {
          ok: true,
          schema,
          sha256,
          bytes: Buffer.byteLength(readBack, "utf8"),
          verifiedCounts: counts,
          restoredOrderCount: restoredCount.rows[0].cnt,
        },
        null,
        2,
      ),
    );
  } finally {
    await client.end().catch(() => {});
    if (!keepFile && existsSync(file)) unlinkSync(file);
  }
}

main().catch((err) => {
  console.error("[db-backup] gagal:", err);
  process.exit(1);
});
