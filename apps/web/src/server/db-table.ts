import "server-only";

import { Prisma } from "@/generated/prisma/client";

/** Nama tabel lengkap dengan skema untuk SQL mentah. `name` selalu konstanta dari kode. */
export const dbTable = (name: string) => {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  return Prisma.raw(`"${schema}"."${name}"`);
};
