import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { resolveAuthSecret } from "../../lib/auth/secret";

import type {
  PurchaseInput,
  PurchaseResult,
  SupplierAdapter,
  SupplierCallbackEvent,
  SupplierProduct,
} from "./types";

/**
 * Adapter supplier SANDBOX_FAKE — PALSU, hanya untuk development & pengujian (10 §2).
 * Nonaktif otomatis di production via `getSupplierAdapter()`.
 *
 * Aturan deterministik via nilai field akun pertama:
 * - "000..." → cek ID NOT_FOUND
 * - "999001..." → purchase PENDING (tunggu callback bertanda tangan atau `getStatus`)
 * - "999002..." → purchase FAILED (TEMPORARY, untuk uji retry + backoff)
 * - "999003..." → purchase FAILED (INVALID_TARGET)
 * - "999004..." → purchase FAILED (BALANCE / saldo supplier habis)
 * - "999005..." → purchase FAILED (FINAL)
 * - lainnya → purchase SUCCESS instan + serial contoh
 */

const NAMES = ["Raka", "Nadia", "Bima", "Sari", "Dimas", "Ayu", "Fajar", "Putri", "Reza", "Lina"];
const TAGS = ["GG", "Pro", "ID", "X", "Max", "Zen", "Kai", "Neo"];

function hash32(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

function shaShort(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 12).toUpperCase();
}

function callbackSecret(): string {
  return (
    process.env.SANDBOX_SUPPLIER_SECRET?.trim() ||
    process.env.SANDBOX_WEBHOOK_SECRET?.trim() ||
    `sandbox-sup:${resolveAuthSecret()}`
  );
}

export function signSandboxSupplierCallback(rawBody: Buffer | string): string {
  return createHmac("sha256", callbackSecret()).update(rawBody).digest("hex");
}

const statusOverrides = new Map<string, PurchaseResult>();
const purchaseOverrides = new Map<string, PurchaseResult>();
let productsOverride: SupplierProduct[] | null = null;
let balanceOverride: bigint | null = null;

/** Override status `getStatus(ref)` untuk pengujian callback / rekonsiliasi. */
export function setSandboxSupplierStatus(ref: string, res: PurchaseResult | null): void {
  if (res === null) statusOverrides.delete(ref);
  else statusOverrides.set(ref, res);
}

/** Override hasil `purchase()` untuk ref tertentu (atau hapus dengan `null`). */
export function setSandboxSupplierPurchase(ref: string, res: PurchaseResult | null): void {
  if (res === null) purchaseOverrides.delete(ref);
  else purchaseOverrides.set(ref, res);
}

/** Override daftar produk `listProducts()` untuk uji sinkron harga & guard rugi. */
export function setSandboxSupplierProducts(products: SupplierProduct[] | null): void {
  productsOverride = products;
}

/** Override saldo `getBalance()` untuk uji alert saldo rendah. */
export function setSandboxSupplierBalance(balance: bigint | null): void {
  balanceOverride = balance;
}

const DEFAULT_PRODUCTS: SupplierProduct[] = [
  {
    supplierCode: "al-dm-86",
    name: "Arena Legends 86 Diamond",
    costPrice: 21_900n,
    available: true,
  },
  {
    supplierCode: "al-dm-172",
    name: "Arena Legends 172 Diamond",
    costPrice: 43_100n,
    available: true,
  },
  {
    supplierCode: "sr-gm-70",
    name: "Sky Raiders 70 Gem",
    costPrice: 9_400n,
    available: true,
  },
];

const callbackBodySchema = z.object({
  eventId: z.string().trim().min(1).max(128),
  ref: z.string().trim().min(1).max(128),
  supplierRef: z.string().trim().max(128).optional(),
  status: z.enum(["SUCCESS", "FAILED"]),
  serial: z.string().trim().max(160).optional(),
  errorKind: z.enum(["TEMPORARY", "FINAL", "BALANCE", "INVALID_TARGET"]).optional(),
  message: z.string().trim().max(240).optional(),
});

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const sandboxFake: SupplierAdapter = {
  code: "SANDBOX_FAKE",
  sandbox: true,

  async checkAccount(game, account) {
    await delay(250);
    const first = Object.values(account)[0] ?? "";
    if (first.startsWith("000")) return { ok: false };
    const h = hash32(`${game}|${Object.values(account).join("|")}`);
    const nickname = `${NAMES[h % NAMES.length]}${TAGS[(h >>> 8) % TAGS.length]}${(h >>> 16) % 100}`;
    return { ok: true, nickname };
  },

  async listProducts() {
    return productsOverride ? [...productsOverride] : [...DEFAULT_PRODUCTS];
  },

  async purchase(input: PurchaseInput): Promise<PurchaseResult> {
    const forced = purchaseOverrides.get(input.ref);
    if (forced) {
      purchaseOverrides.delete(input.ref);
      return forced;
    }

    const first = (Object.values(input.account)[0] ?? "").trim();
    const supplierRef = `SBXSP-${shaShort(input.ref)}`;

    if (first.startsWith("999001")) {
      return {
        status: "PENDING",
        supplierRef,
        message: "Transaksi diproses supplier, menunggu callback.",
        rawSummary: { sandbox: true, scenario: "PENDING", supplierCode: input.supplierCode },
      };
    }
    if (first.startsWith("999002")) {
      return {
        status: "FAILED",
        supplierRef,
        errorKind: "TEMPORARY",
        message: "Gangguan sementara dari server supplier.",
        rawSummary: { sandbox: true, scenario: "TEMPORARY", supplierCode: input.supplierCode },
      };
    }
    if (first.startsWith("999003")) {
      return {
        status: "FAILED",
        supplierRef,
        errorKind: "INVALID_TARGET",
        message: "ID akun tujuan tidak valid menurut supplier.",
        rawSummary: { sandbox: true, scenario: "INVALID_TARGET", supplierCode: input.supplierCode },
      };
    }
    if (first.startsWith("999004")) {
      return {
        status: "FAILED",
        supplierRef,
        errorKind: "BALANCE",
        message: "Saldo akun supplier tidak cukup.",
        rawSummary: { sandbox: true, scenario: "BALANCE", supplierCode: input.supplierCode },
      };
    }
    if (first.startsWith("999005")) {
      return {
        status: "FAILED",
        supplierRef,
        errorKind: "FINAL",
        message: "Gagal final dari supplier.",
        rawSummary: { sandbox: true, scenario: "FINAL", supplierCode: input.supplierCode },
      };
    }

    return {
      status: "SUCCESS",
      supplierRef,
      serial: `SN-${shaShort(input.ref)}`,
      rawSummary: {
        sandbox: true,
        scenario: "SUCCESS",
        supplierCode: input.supplierCode,
        costPrice: input.costPrice.toString(),
      },
    };
  },

  async getStatus(ref: string): Promise<PurchaseResult> {
    return (
      statusOverrides.get(ref) ?? {
        status: "PENDING",
        supplierRef: `SBXSP-${shaShort(ref)}`,
        rawSummary: { sandbox: true, pending: true },
      }
    );
  },

  async verifyCallback(rawBody: Buffer, headers: Headers): Promise<SupplierCallbackEvent | null> {
    const sig = headers.get("x-sandbox-signature")?.trim() ?? "";
    if (!/^[0-9a-f]{64}$/i.test(sig)) return null;
    const expected = signSandboxSupplierCallback(rawBody);
    const a = Buffer.from(sig.toLowerCase(), "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

    let json: unknown;
    try {
      json = JSON.parse(rawBody.toString("utf8"));
    } catch {
      return null;
    }
    const parsed = callbackBodySchema.safeParse(json);
    if (!parsed.success) return null;

    return {
      eventId: parsed.data.eventId,
      ref: parsed.data.ref,
      supplierRef: parsed.data.supplierRef,
      status: parsed.data.status,
      serial: parsed.data.serial,
      errorKind: parsed.data.errorKind,
      message: parsed.data.message,
      rawSummary: {
        sandbox: true,
        eventId: parsed.data.eventId,
        ref: parsed.data.ref,
        status: parsed.data.status,
      },
    };
  },

  async getBalance(): Promise<bigint> {
    return balanceOverride ?? 5_000_000n;
  },
};
