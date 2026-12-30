import { existsSync } from "node:fs";

import { Client } from "pg";

/**
 * Bersihkan jejak E2E di DB dev: game "Uji Game …" yang dibuat tes CMS diarsipkan
 * (ARCHIVED → hilang dari toko, riwayat audit tetap utuh). Akun toko uji `e2e-…@example.test`
 * dihapus (data pribadi uji, bukan data bisnis).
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
    // Akun uji E2E (Batch 04): sesi, kredensial, 2FA, ID tersimpan ikut terhapus (cascade).
    // Hanya pola `e2e-…@example.test` (domain cadangan RFC 2606) — tidak menyentuh akun lain.
    // Undangan CMS dari tes (`cms-auth.spec.ts`) ikut dihapus; riwayatnya tetap di log audit.
    await client.query(`DELETE FROM "${schema}"."CmsUser" WHERE email LIKE 'e2e-%@example.test'`);
    await client.query(`DELETE FROM "${schema}"."BlacklistEntry" WHERE reason LIKE 'E2E %'`);
    await client.query(`DELETE FROM "${schema}"."PromoCode" WHERE code LIKE 'E2E-CARD-%'`);
    await client.query(`DELETE FROM "${schema}"."ReconciliationRun" WHERE notes LIKE 'E2E %'`);
    // Bersihkan ulasan & log notifikasi milik order uji E2E (`e2e-...@example.test`).
    await client.query(
      `DELETE FROM "${schema}"."Review" r USING "${schema}"."Order" o WHERE r."orderId" = o.id AND o.email LIKE 'e2e-%@example.test'`,
    );
    await client.query(
      `DELETE FROM "${schema}"."RefundRequest" r USING "${schema}"."Order" o WHERE r."orderId" = o.id AND o.email LIKE 'e2e-%@example.test'`,
    );
    await client.query(
      `DELETE FROM "${schema}"."NotificationLog" n USING "${schema}"."Order" o WHERE n."orderId" = o.id AND o.email LIKE 'e2e-%@example.test'`,
    );
    // Anonimkan akun uji yang sudah punya ledger append-only (WalletEntry/PointEntry); sisanya hapus.
    await client.query(
      `UPDATE "${schema}"."User" u SET email = 'deleted-' || u.id || '@deleted.invalid', name = 'Deleted Test', phone = '' WHERE email LIKE 'e2e-%@example.test' AND (EXISTS (SELECT 1 FROM "${schema}"."WalletEntry" w WHERE w."userId" = u.id) OR EXISTS (SELECT 1 FROM "${schema}"."PointEntry" p WHERE p."userId" = u.id))`,
    );
    await client.query(`DELETE FROM "${schema}"."User" WHERE email LIKE 'e2e-%@example.test'`);
  } catch (error) {
    console.warn("[e2e teardown] gagal membersihkan data uji:", error);
  } finally {
    await client.end().catch(() => {});
  }
}
