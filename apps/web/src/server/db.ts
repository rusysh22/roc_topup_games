import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";
import { withPiiEncryption } from "@/lib/pii/extension";

/**
 * Prisma client tunggal (Prisma 7 + driver adapter pg).
 * Dibuat MALAS saat query pertama — impor modul tidak butuh DB, sehingga `next build`
 * di CI tanpa Postgres tetap jalan. Di dev, instance disimpan di `globalThis` agar hot
 * reload tidak membuka koneksi baru terus.
 * `DATABASE_SCHEMA` opsional memilih schema Postgres (tes integrasi memakai `rd_test`,
 * karena `prisma dev` hanya punya satu database fisik — lihat 03_MEMORY).
 */
export function createPrisma(url = process.env.DATABASE_URL, schema = process.env.DATABASE_SCHEMA) {
  if (!url) throw new Error("DATABASE_URL belum diisi (lihat .env.example)");
  // `prisma dev` (PGlite) hanya aman dengan SATU koneksi: query paralel di koneksi berbeda
  // merusak protokol (error 08P01). Set DATABASE_POOL_MAX=1 untuk prisma dev (lihat .env.example).
  const max = Number.parseInt(process.env.DATABASE_POOL_MAX ?? "", 10);
  const adapter = new PrismaPg(
    { connectionString: url, ...(Number.isInteger(max) && max > 0 && { max }) },
    schema ? { schema } : undefined,
  );
  return withPiiEncryption(new PrismaClient({ adapter }));
}

// Kunci global baru sejak D-053 (enum level baru) agar hot reload tidak memakai klien lama.
const globalForPrisma = globalThis as unknown as { rdPrismaLevels?: PrismaClient };

function client(): PrismaClient {
  if (!globalForPrisma.rdPrismaLevels) globalForPrisma.rdPrismaLevels = createPrisma();
  return globalForPrisma.rdPrismaLevels;
}

export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const c = client();
    const value = Reflect.get(c, prop, c) as unknown;
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(c) : value;
  },
});

export type Db = PrismaClient;
/** Klien transaksi interaktif (`db.$transaction(async (tx) => …)`). */
export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
