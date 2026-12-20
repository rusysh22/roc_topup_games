import "server-only";

import { sandboxFake } from "./sandbox-fake";
import type { SupplierAdapter } from "./types";

const ADAPTERS: Record<string, SupplierAdapter> = {
  SANDBOX_FAKE: sandboxFake,
};

/**
 * Ambil adapter supplier berdasarkan nama kode di `Supplier.adapter`.
 * Adapter `sandbox` (SANDBOX_FAKE) otomatis mati saat `NODE_ENV === "production"`.
 */
export function getSupplierAdapter(code: string): SupplierAdapter | null {
  const adapter = ADAPTERS[code];
  if (!adapter) return null;
  if (adapter.sandbox && process.env.NODE_ENV === "production") return null;
  return adapter;
}
