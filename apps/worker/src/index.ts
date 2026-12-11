/**
 * Entry worker Rusydani Diamond.
 *
 * Status Batch 00: STUB. Belum ada pg-boss dan belum ada job nyata — itu masuk
 * Batch 05/06 (`core_docs/05_ARCHITECTURE.md` §1 "Monolit modular", §2).
 * Menjalankan proses ini sekarang hanya menulis satu baris log lalu keluar,
 * supaya `npm run typecheck` dan CI mencakup paket ini sejak awal.
 */

export type WorkerJobName =
  "fulfill" | "notify" | "reconcile-payment" | "expire-order" | "release-promo";

export type WorkerJob = {
  name: WorkerJobName;
  payload: Record<string, unknown>;
  idempotencyKey: string;
};

export function describeWorker(): string {
  return "rd-worker: scaffold, belum ada job terdaftar (Batch 05/06)";
}

function main(): void {
  console.log(describeWorker());
}

main();
