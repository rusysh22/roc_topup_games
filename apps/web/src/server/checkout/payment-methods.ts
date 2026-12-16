import "server-only";

import { PAYMENT_GROUPS, type PayMethod } from "@/lib/checkout/totals";

import { db } from "../db";
import { mediaUrl } from "../storage";

/**
 * Metode bayar aktif untuk checkout (D-023), urut grup CHK-11 lalu sortOrder. Hanya field yang
 * dibutuhkan tampilan & hitung total — nama adapter gateway tidak dikirim ke klien.
 */
export async function listPaymentMethods(): Promise<PayMethod[]> {
  const rows = await db.paymentMethod.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
  });
  const rank = (g: string) => PAYMENT_GROUPS.indexOf(g as PayMethod["group"]);
  return rows
    .filter((r) => rank(r.group) >= 0)
    .sort((a, b) => rank(a.group) - rank(b.group))
    .map((r) => ({
      code: r.code,
      group: r.group,
      name: { id: r.nameId, en: r.nameEn || r.nameId },
      logoUrl: mediaUrl(r.logoKey),
      feeFlat: r.feeFlat,
      feeBp: r.feeBp,
      feePaidBy: r.feePaidBy,
      minAmount: r.minAmount,
      maxAmount: r.maxAmount,
    }));
}
