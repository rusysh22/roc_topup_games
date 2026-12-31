import "server-only";

import { josjis } from "./josjis";
import { lapakgaming } from "./lapakgaming";
import { sandboxFake } from "./sandbox-fake";
import type { SupplierAdapter } from "./types";

import { sandboxMode } from "../sandbox";

const ADAPTERS: Record<string, SupplierAdapter> = {
  SANDBOX_FAKE: sandboxFake,
  JOSJIS: josjis,
  LAPAKGAMING: lapakgaming,
};

/**
 * Ambil adapter supplier berdasarkan nama kode di `Supplier.adapter`.
 * Adapter `sandbox` (SANDBOX_FAKE) otomatis mati saat `NODE_ENV === "production"`.
 */
export function getSupplierAdapter(code: string): SupplierAdapter | null {
  const adapter = ADAPTERS[code];
  if (!adapter) return null;
  if (adapter.sandbox && process.env.NODE_ENV === "production" && !sandboxMode()) return null;
  return adapter;
}
