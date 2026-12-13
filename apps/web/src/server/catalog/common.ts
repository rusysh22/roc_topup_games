import type { z } from "zod";

import { assertCan, ForbiddenError, type Permission } from "../policy";
import type { Actor } from "../audit";

import { fieldErrors } from "./schemas";

/** Hasil mutasi: sukses dengan id, atau error per field berupa KODE (diterjemahkan UI). */
export type MutationResult =
  { ok: true; id: string } | { ok: false; errors: Record<string, string> };

/**
 * Ukuran halaman daftar CMS. Query daftar (rows + count) memakai `Promise.all` lewat pool,
 * BUKAN `$transaction([...])`: di dalam transaksi Prisma memuat relasi paralel pada satu
 * koneksi (tidak aman di PGlite, deprecated di pg@9). Snapshot konsisten tidak diperlukan.
 */
export const PAGE_SIZE = 50;

export type ListQuery = {
  q?: string;
  page?: number;
  /** Facet aktif, mis. `{ status: "ACTIVE", game: "<id>" }`. */
  filters?: Record<string, string | undefined>;
};

export type ListResult<T> = { rows: T[]; total: number; page: number; pageCount: number };

export function paging(query: ListQuery): { skip: number; take: number; page: number } {
  const page = Math.max(1, Math.floor(query.page ?? 1));
  return { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, page };
}

export function listResult<T>(rows: T[], total: number, page: number): ListResult<T> {
  return { rows, total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export class NotFoundError extends Error {
  readonly code = "NOT_FOUND";
}

/** Prisma P2002 (unique) → kode `taken` pada field yang diberi. */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002"
  );
}

/**
 * Bungkus mutasi CMS: cek izin di SERVER, validasi Zod, lalu jalankan `run`.
 * Error yang diketahui diubah jadi kode; error lain dilempar (jangan disembunyikan).
 */
export async function mutate<S extends z.ZodType>(
  actor: Actor,
  permission: Permission,
  schema: S,
  raw: unknown,
  run: (input: z.output<S>) => Promise<string>,
  uniqueField?: string,
): Promise<MutationResult> {
  try {
    assertCan(actor.role, permission);
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, errors: { _form: "forbidden" } };
    throw error;
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  try {
    return { ok: true, id: await run(parsed.data) };
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, errors: error.errors };
    if (error instanceof NotFoundError) return { ok: false, errors: { _form: "notFound" } };
    if (isUniqueViolation(error))
      return { ok: false, errors: { [uniqueField ?? "_form"]: "taken" } };
    throw error;
  }
}

/** Error validasi bisnis dari dalam `run` (mis. guard rugi). */
export class FieldError extends Error {
  constructor(readonly errors: Record<string, string>) {
    super("FieldError");
  }
}

export function searchTerm(q: string | undefined): string | undefined {
  const term = q?.trim();
  return term ? term.slice(0, 80) : undefined;
}
