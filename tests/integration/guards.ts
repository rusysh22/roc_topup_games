import type { Tx } from "@/server/db";
import { db } from "@/server/db";

const TRIGGERS = { Order: "order_guard", Payment: "payment_guard" } as const;

/**
 * Lewati kunci tabel keuangan (D-076) untuk menyiapkan keadaan uji, mis. memundurkan tanggal atau
 * meniru orang yang mengubah data langsung di database. `ALTER TABLE` ikut transaksi: bila tes
 * gagal di tengah, kunci otomatis terpasang lagi.
 */
export async function withoutGuard<T>(
  table: keyof typeof TRIGGERS,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  return db.$transaction(async (tx) => {
    const ref = `rd_test."${table}"`;
    await tx.$executeRawUnsafe(`ALTER TABLE ${ref} DISABLE TRIGGER ${TRIGGERS[table]}`);
    const out = await fn(tx as Tx);
    await tx.$executeRawUnsafe(`ALTER TABLE ${ref} ENABLE TRIGGER ${TRIGGERS[table]}`);
    return out;
  });
}
