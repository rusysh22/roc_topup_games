/**
 * Enkripsi data lama (feedback R12) — jalankan SETELAH `prisma migrate deploy`:
 *
 *   npm run db:encrypt-pii
 *
 * Idempoten (aman diulang): hanya baris yang masih polos yang diubah.
 * - User.phone / Order.phone      → `enc:v1:…` + `phoneHash`
 * - NotificationLog.recipient     → `enc:v1:…`
 * - OutboxJob.payload.phone       → `enc:v1:…` (job yang belum diproses)
 * - PromoRedemption.userKey `wa:<nomor>` → `wa:<sidik>` (batas pemakaian promo per nomor)
 *
 * Memakai klien Prisma TANPA ekstensi agar nilai mentah terbaca apa adanya. Kunci dari
 * `PII_ENCRYPTION_KEY` (wajib di production). Tidak mencetak nomor apa pun ke log.
 */
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient, type Prisma } from "../apps/web/src/generated/prisma/client";
import { encryptPii, isEncrypted, phoneLookupHash } from "../apps/web/src/lib/pii/crypto";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL belum diisi.");
  process.exit(1);
}
const schema = process.env.DATABASE_SCHEMA;
const raw = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url, max: 1 }, schema ? { schema } : undefined),
});

const BATCH = 500;

async function users(): Promise<number> {
  let n = 0;
  for (;;) {
    const rows = await raw.user.findMany({
      where: { phone: { not: "" }, NOT: { phone: { startsWith: "enc:v1:" } } },
      select: { id: true, phone: true },
      take: BATCH,
    });
    if (!rows.length) return n;
    for (const r of rows)
      await raw.user.update({
        where: { id: r.id },
        data: { phone: encryptPii(r.phone), phoneHash: phoneLookupHash(r.phone) },
      });
    n += rows.length;
  }
}

async function orders(): Promise<number> {
  let n = 0;
  for (;;) {
    const rows = await raw.order.findMany({
      where: { phone: { not: "" }, NOT: { phone: { startsWith: "enc:v1:" } } },
      select: { id: true, phone: true },
      take: BATCH,
    });
    if (!rows.length) return n;
    for (const r of rows)
      await raw.order.update({
        where: { id: r.id },
        data: { phone: encryptPii(r.phone), phoneHash: phoneLookupHash(r.phone) },
      });
    n += rows.length;
  }
}

async function recipients(): Promise<number> {
  let n = 0;
  for (;;) {
    const rows = await raw.notificationLog.findMany({
      where: { recipient: { not: "" }, NOT: { recipient: { startsWith: "enc:v1:" } } },
      select: { id: true, recipient: true },
      take: BATCH,
    });
    if (!rows.length) return n;
    for (const r of rows)
      await raw.notificationLog.update({
        where: { id: r.id },
        data: { recipient: encryptPii(r.recipient) },
      });
    n += rows.length;
  }
}

async function outbox(): Promise<number> {
  let n = 0;
  const rows = await raw.outboxJob.findMany({ select: { id: true, payload: true } });
  for (const r of rows) {
    const p = r.payload as Record<string, unknown> | null;
    if (!p || typeof p !== "object" || Array.isArray(p)) continue;
    if (typeof p.phone !== "string" || !p.phone || isEncrypted(p.phone)) continue;
    const next = { ...p, phone: encryptPii(p.phone), phoneHash: phoneLookupHash(p.phone) };
    await raw.outboxJob.update({
      where: { id: r.id },
      data: { payload: next as Prisma.InputJsonValue },
    });
    n++;
  }
  return n;
}

async function promoKeys(): Promise<number> {
  const rows = await raw.promoRedemption.findMany({
    where: { userKey: { startsWith: "wa:" } },
    select: { id: true, userKey: true },
  });
  let n = 0;
  for (const r of rows) {
    const value = r.userKey.slice(3);
    // Sudah berupa sidik (64 hex) → lewati.
    if (/^[0-9a-f]{64}$/.test(value)) continue;
    await raw.promoRedemption.update({
      where: { id: r.id },
      data: { userKey: `wa:${phoneLookupHash(value)}` },
    });
    n++;
  }
  return n;
}

async function main() {
  const result = {
    users: await users(),
    orders: await orders(),
    notificationRecipients: await recipients(),
    outboxJobs: await outbox(),
    promoRedemptionKeys: await promoKeys(),
  };
  console.log("Enkripsi PII selesai:", JSON.stringify(result));
}

main()
  .catch((err: unknown) => {
    console.error("Enkripsi PII gagal:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => raw.$disconnect());
