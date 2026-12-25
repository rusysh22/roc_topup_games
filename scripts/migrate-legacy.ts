/**
 * CLI migrasi pengguna/saldo/poin dari situs lama (Batch 13). Lihat format CSV di
 * apps/web/src/lib/migration/legacy-csv.ts dan langkah cutover di core_docs/15_LAUNCH_AND_RUNBOOK.md.
 *
 *   npm run migrate:legacy -- --file ../../legacy/users.csv            # dry-run (tidak menulis)
 *   npm run migrate:legacy -- --file ../../legacy/users.csv --apply    # tulis ke DB
 *
 * Path file relatif terhadap apps/web (skrip dijalankan dari sana agar alias `@/` terbaca).
 * Laporan lengkap ditulis ke .data/migration/ (berisi email: jangan dibagikan di luar tim).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { validateLegacyCsv, sumLegacy } from "@/lib/migration/legacy-csv";
import { formatMoney } from "@/lib/format";
import { importLegacyUsers } from "@/server/migration/legacy-import";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const file = arg("--file");
  const apply = process.argv.includes("--apply");
  if (!file) {
    console.error("Pakai: npm run migrate:legacy -- --file <users.csv> [--apply]");
    process.exit(2);
  }

  const { rows, errors } = validateLegacyCsv(readFileSync(path.resolve(file), "utf8"));
  const totals = sumLegacy(rows);
  console.log(
    `Baris valid: ${totals.users} · total saldo ${formatMoney(totals.balance, "id")} · total poin ${totals.points}`,
  );

  if (errors.length > 0) {
    console.error(
      `\n${errors.length} baris bermasalah — perbaiki CSV dulu, tidak ada yang ditulis:`,
    );
    for (const e of errors.slice(0, 50))
      console.error(`  baris ${e.line} · ${e.field}: ${e.message}`);
    process.exit(1);
  }

  const { results, reconciliation } = await importLegacyUsers(rows, { apply });
  const count = (key: "user" | "balance" | "points", value: string) =>
    results.filter((r) => r[key] === value).length;

  console.log(
    apply
      ? "\nMODE: APPLY (ditulis ke database)"
      : "\nMODE: DRY-RUN (tidak ada yang ditulis; tambah --apply untuk menjalankan)",
  );
  console.log(
    apply
      ? `Pengguna dibuat ${count("user", "created")} · sudah ada ${count("user", "existing")} · saldo dikredit ${count("balance", "credited")} (sudah sebelumnya ${count("balance", "already")}) · poin dikredit ${count("points", "credited")} (sudah ${count("points", "already")})`
      : `Akan dibuat ${count("user", "would-create")} · cocok dengan akun yang ada ${count("user", "would-use-existing")} · saldo akan dikredit ${count("balance", "would-credit")} (sudah ${count("balance", "already")})`,
  );

  if (reconciliation) {
    const r = reconciliation;
    console.log("\nREKONSILIASI (CSV vs ledger)");
    console.log(`  Pengguna   ${r.csv.users} vs ${r.ledger.users}`);
    console.log(
      `  Saldo      ${formatMoney(r.csv.balance, "id")} vs ${formatMoney(r.ledger.balance, "id")}`,
    );
    console.log(`  Poin       ${r.csv.points} vs ${r.ledger.points}`);
    console.log(
      r.matches
        ? "  COCOK — siap ditandatangani Klien (Lampiran G)."
        : "  TIDAK COCOK — periksa laporan sebelum membuka toko.",
    );
  }

  const outDir = path.resolve(".data/migration");
  mkdirSync(outDir, { recursive: true });
  const out = path.join(
    outDir,
    `legacy-${apply ? "apply" : "dryrun"}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
  );
  writeFileSync(
    out,
    JSON.stringify(
      { apply, totals, results, reconciliation },
      (_k, v) => (typeof v === "bigint" ? v.toString() : v),
      2,
    ),
  );
  console.log(`\nLaporan: ${out}`);
  process.exit(reconciliation && !reconciliation.matches ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
