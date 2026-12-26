import type { PrismaClient } from "@/generated/prisma/client";

import { decryptPiiResult, transformPiiArgs } from "./prisma-pii";

/**
 * Nomor HP & penerima notifikasi terenkripsi saat disimpan (feedback R12). Semua operasi model
 * lewat sini: argumen dienkripsi / di-hash, hasil didekripsi — kode aplikasi tetap memakai
 * `phone` polos. Dipakai klien aplikasi (`server/db.ts`), seed dev, dan skrip migrasi.
 * Query mentah (`$queryRaw` / `$executeRaw`) TIDAK lewat sini.
 */
export function withPiiEncryption(base: PrismaClient): PrismaClient {
  return base.$extends({
    name: "pii-encryption",
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          const result = await query(transformPiiArgs(args) as typeof args);
          return decryptPiiResult(result);
        },
      },
    },
  }) as unknown as PrismaClient;
}
