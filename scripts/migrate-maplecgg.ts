/**
 * Migrasi MapleCGG dari dump SQL: katalog → pengguna, saldo, poin → riwayat pesanan (D-049..D-052).
 *
 *   npm run migrate:maplecgg -- --dump <file.sql>            # uji coba: hanya membaca dump
 *   npm run migrate:maplecgg -- --dump <file.sql> --apply    # tulis ke DB (aman diulang)
 *   --exclude 7,8    ID pengguna lama yang ditahan beserta pesanannya (bawaan: tidak ada).
 *
 * Akun internal (ID 5 & 20, D-054) ikut dengan saldo & poin 0; pesanannya bukan omzet.
 *
 * Dump berisi data pribadi: simpan di luar repo. Keluaran layar hanya angka ringkasan.
 */
import path from "node:path";

import { formatMoney } from "@/lib/format";
import { sumLegacy } from "@/lib/migration/legacy-csv";
import { readLegacyDump } from "@/lib/migration/legacy-dump";
import { INTERNAL_USERS, mapUsers } from "@/lib/migration/legacy-map";
import { db } from "@/server/db";
import { importCatalog, planCatalog } from "@/server/migration/legacy-catalog";
import { importLegacyUsers } from "@/server/migration/legacy-import";
import {
  importOrders,
  planOrders,
  reconcileOrders,
  sumBalances,
} from "@/server/migration/legacy-orders";

const TABLES = [
  "jenis",
  "jenis_layanan",
  "kategori",
  "layanan",
  "metode_pembayaran",
  "pesanan",
  "provider",
  "tipe_form",
  "users",
] as const;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const rp = (v: bigint) => formatMoney(v, "id");

async function main() {
  const file = arg("--dump");
  const apply = process.argv.includes("--apply");
  if (!file) {
    console.error("Pakai: npm run migrate:maplecgg -- --dump <file.sql> [--exclude 7,8] [--apply]");
    process.exit(2);
  }
  const excluded = new Set(
    (arg("--exclude") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );

  const tables = await readLegacyDump(path.resolve(file), TABLES);
  const catalog = planCatalog(tables);
  const users = mapUsers(tables.users!, excluded);
  const orders = planOrders(tables, catalog, excluded);
  const totals = sumLegacy(users.rows);
  const count = (s: string) => catalog.games.filter((g) => g.status === s).length;

  console.log(apply ? "MODE: APPLY (menulis ke database)" : "MODE: UJI COBA (tidak menulis)");
  console.log(
    `\nKATALOG\n  Game: ${count("DRAFT")} draf untuk ditinjau, ${count("ARCHIVED")} arsip` +
      `\n  Produk: ${catalog.skus.length - catalog.games.length} (aktif ${catalog.skus.filter((s) => s.data.active).length})` +
      `\n  Produk aktif lama yang dinonaktifkan karena harga: ${catalog.problems.map((p) => `${p.sku} ${p.problem}`).join(", ") || "–"}`,
  );
  console.log(
    `\nPENGGUNA\n  ${totals.users} akun, saldo ${rp(totals.balance)}, poin ${totals.points}` +
      `\n  Dengan password lama: ${users.rows.filter((u) => u.passwordHash).length}` +
      `\n  Nomor HP tidak sah (dikosongkan): ${users.phonesCleared}` +
      `\n  Internal: ID ${[...INTERNAL_USERS].join(", ")}, saldo lama ${rp(sumBalances(tables, INTERNAL_USERS))} tidak dibawa` +
      `\n  Ditahan: ID ${[...excluded].join(", ") || "–"}, saldo ${rp(sumBalances(tables, excluded))}` +
      `\n  Bermasalah: ${users.errors.map((e) => `ID ${e.legacyId} (${e.field})`).join(", ") || "–"}`,
  );
  const s = orders.skipped;
  console.log(
    `\nPESANAN\n  ${orders.orders.length} dari ${tables.pesanan!.length}` +
      Object.entries(orders.byStatus)
        .map(([k, v]) => `\n  ${k.padEnd(10)}${v.count} pesanan, ${rp(v.total)}`)
        .join("") +
      `\n  Akun internal (bukan omzet): ${orders.internal.count} pesanan, sukses ${rp(orders.internal.successTotal)}` +
      `\n  Milik akun terdaftar: ${orders.orders.filter((o) => o.legacyUserId).length}` +
      `\n  Produk sudah dihapus (pakai SKU arsip): ${orders.orders.filter((o) => !o.skuKnown).length}` +
      `\n  Data akun game disimpan: ${orders.accountDataKept}` +
      `\n  Tanpa nomor HP sah: ${orders.withoutPhone}` +
      `\n  Dilewati: akun ditahan ${s.EXCLUDED_USER}, bukan produk ${s.NOT_PRODUCT}, belum selesai ${s.IN_PROGRESS}, tidak sah ${s.INVALID}`,
  );
  if (users.errors.length > 0 || s.INVALID > 0) {
    console.error("\nAda baris yang tidak bisa dipetakan. Tidak ada yang ditulis.");
    process.exit(1);
  }
  if (!apply) return;

  const cat = await importCatalog(catalog);
  console.log(`\nKatalog tersimpan: game baru ${cat.games}, produk baru ${cat.skus}`);
  const { reconciliation } = await importLegacyUsers(users.rows, { apply: true });
  console.log(
    `Pengguna: ${reconciliation!.ledger.users}, saldo ${rp(reconciliation!.ledger.balance)}, poin ${reconciliation!.ledger.points} → ${reconciliation!.matches ? "COCOK" : "TIDAK COCOK"}`,
  );
  const ids = new Map<string, string>();
  for (let i = 0; i < users.rows.length; i += 500) {
    const part = users.rows.slice(i, i + 500).map((u) => u.email);
    for (const u of await db.user.findMany({
      where: { email: { in: part } },
      select: { id: true, email: true },
    }))
      ids.set(u.email, u.id);
  }
  const byLegacy = new Map(
    users.rows.flatMap((u) => {
      const id = ids.get(u.email);
      return id ? [[u.legacyId, { id, email: u.email }] as const] : [];
    }),
  );
  let last = 0;
  const res = await importOrders(tables, orders, byLegacy, (done, total) => {
    const pct = Math.floor((done / total) * 10);
    if (pct > last) console.log(`  pesanan ${(last = pct) * 10}%`);
  });
  const check = await reconcileOrders(orders);
  console.log(`Pesanan baru ${res.created}, sudah ada ${res.existing}`);
  for (const l of check.lines)
    console.log(
      `  ${l.status.padEnd(10)}dump ${l.dump.count} / ${rp(l.dump.total)} · DB ${l.db.count} / ${rp(l.db.total)}`,
    );
  console.log(check.matches ? "  COCOK" : "  TIDAK COCOK");
  process.exit(check.matches && reconciliation!.matches ? 0 : 1);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
