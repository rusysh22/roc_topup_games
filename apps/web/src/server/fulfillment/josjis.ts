import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { splitAccount } from "./account-target";
import type {
  PurchaseErrorKind,
  PurchaseInput,
  PurchaseResult,
  SupplierAdapter,
  SupplierCallbackEvent,
  SupplierProduct,
} from "./types";

/**
 * Adapter JosJis Topup — API reseller v2 (https://josjistopup.com/api-docs, D-057).
 *
 * Aturan uang: `FAILED` hanya dikembalikan bila pesanan PASTI tidak dibuat atau saldonya sudah
 * dikembalikan. Hasil yang tidak diketahui (timeout, 5xx, respons rusak) menjadi `PENDING`,
 * lalu dipastikan lewat webhook atau `/status` memakai `reference_id`. Bila dianggap gagal,
 * mesin akan memesan lagi dengan ref baru dan item bisa terkirim dua kali.
 */

const BASE_URL = "https://josjistopup.com/api/v2";
const ORDER_TIMEOUT_MS = 30_000;
const READ_TIMEOUT_MS = 15_000;
const PER_PAGE = 500;
const MAX_PAGES = 40;

/** Ditolak sebelum pesanan dibuat; boleh dicoba lagi atau dialihkan ke supplier cadangan. */
const NOT_CREATED_RETRYABLE = new Set([
  "MISSING_API_KEY",
  "INVALID_API_KEY",
  "ACCOUNT_SUSPENDED",
  "API_DISABLED",
  "TWO_FACTOR_REQUIRED",
  "IP_NOT_ALLOWED",
  "RATE_LIMITED",
  "MAINTENANCE",
  "PRODUCT_UNAVAILABLE",
]);

const envelopeSchema = z.object({
  success: z.boolean(),
  code: z.string(),
  message: z.string().catch(""),
  data: z.unknown().optional(),
  errors: z.record(z.string(), z.unknown()).optional().catch(undefined),
  meta: z.unknown().optional(),
  request_id: z.string().optional().catch(undefined),
});
type Envelope = z.infer<typeof envelopeSchema>;

const rupiah = z.number().int().nonnegative();

const orderSchema = z.object({
  order_id: z.string().min(1).max(128),
  reference_id: z.string().min(1).max(128),
  status: z.string(),
  price: rupiah.optional().catch(undefined),
  serial_number: z.string().nullish().catch(null),
  note: z.string().nullish().catch(null),
});
type JosjisOrder = z.infer<typeof orderSchema>;

const productsSchema = z.array(
  z.object({
    id: z.union([z.number().int(), z.string()]),
    name: z.string(),
    category: z.object({ name: z.string() }).optional().catch(undefined),
    price: rupiah,
    status: z.string(),
  }),
);
const pageMetaSchema = z.object({ total_pages: z.number().int().nonnegative() });
const balanceSchema = z.object({ balance: rupiah });
const webhookSchema = z.object({ event_id: z.string().min(1).max(128), data: orderSchema });

function apiKey(): string {
  return process.env.SUPPLIER_JOSJIS_API_KEY?.trim() ?? "";
}

async function request(
  path: string,
  init: { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number } = {},
): Promise<Envelope> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: init.method ?? "GET",
    headers: {
      "X-API-Key": apiKey(),
      Accept: "application/json",
      ...(init.body !== undefined && { "Content-Type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(init.timeoutMs ?? READ_TIMEOUT_MS),
  });
  return envelopeSchema.parse(await res.json());
}

/** Untuk baca data (saldo, produk): kegagalan dilempar agar sinkron tidak dianggap sukses. */
async function read(path: string): Promise<Envelope> {
  if (!apiKey()) throw new Error("API key JosJis belum diisi di server.");
  const env = await request(path);
  if (!env.success) throw new Error(`${env.code}: ${env.message}`.slice(0, 200));
  return env;
}

/** Nama field sesuai dokumentasi: `user_id` dan `zone_id`. */
export function josjisTarget(account: Record<string, string>): {
  user_id: string;
  zone_id?: string;
} {
  const { userId, zoneId } = splitAccount(account);
  return { user_id: userId, ...(zoneId && { zone_id: zoneId }) };
}

function orderResult(order: JosjisOrder): PurchaseResult {
  const base = {
    supplierRef: order.order_id,
    rawSummary: {
      supplierStatus: order.status,
      price: order.price ?? null,
      note: order.note?.slice(0, 200) ?? null,
    },
  };
  if (order.status === "success") {
    return { ...base, status: "SUCCESS", serial: order.serial_number?.slice(0, 160) ?? "" };
  }
  if (order.status === "refunded" || order.status === "canceled") {
    return {
      ...base,
      status: "FAILED",
      errorKind: "FINAL",
      message: order.note?.slice(0, 200) || "Pesanan gagal di JosJis, saldo dikembalikan.",
    };
  }
  return { ...base, status: "PENDING" };
}

function unknownResult(reason: string): PurchaseResult {
  return {
    status: "PENDING",
    message: "Hasil dari JosJis belum pasti, menunggu cek status.",
    rawSummary: { unknown: true, reason: reason.slice(0, 200) },
  };
}

function rejected(env: Envelope): PurchaseResult {
  let errorKind: PurchaseErrorKind;
  if (NOT_CREATED_RETRYABLE.has(env.code)) {
    errorKind = "TEMPORARY";
  } else if (env.code === "INSUFFICIENT_BALANCE") {
    errorKind = "BALANCE";
  } else if (env.code === "VALIDATION_ERROR") {
    const fields = Object.keys(env.errors ?? {});
    errorKind = fields.some((f) => ["user_id", "zone_id", "server_id"].includes(f))
      ? "INVALID_TARGET"
      : "FINAL";
  } else if (env.code === "PRODUCT_NOT_FOUND" || env.code === "INVALID_JSON") {
    errorKind = "FINAL";
  } else {
    // INTERNAL_ERROR, REFERENCE_ID_CONFLICT, dan kode baru: pesanan mungkin sudah ada.
    return unknownResult(env.code);
  }
  return {
    status: "FAILED",
    errorKind,
    message: `${env.code}: ${env.message}`.slice(0, 200),
    rawSummary: { code: env.code, requestId: env.request_id ?? null },
  };
}

export const josjis: SupplierAdapter = {
  code: "JOSJIS",
  sandbox: false,
  supportsAccountCheck: false,

  async checkAccount() {
    throw new Error("JosJis tidak menyediakan cek akun.");
  },

  async listProducts(): Promise<SupplierProduct[]> {
    const out: SupplierProduct[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const env = await read(`/products?per_page=${PER_PAGE}&page=${page}`);
      for (const p of productsSchema.parse(env.data)) {
        out.push({
          supplierCode: String(p.id),
          name: p.category ? `${p.category.name} ${p.name}` : p.name,
          costPrice: BigInt(p.price),
          available: p.status === "available",
        });
      }
      if (page >= pageMetaSchema.parse(env.meta).total_pages) return out;
    }
    throw new Error("Daftar produk JosJis melebihi batas halaman.");
  },

  async purchase(input: PurchaseInput): Promise<PurchaseResult> {
    if (!apiKey()) {
      return {
        status: "FAILED",
        errorKind: "TEMPORARY",
        message: "API key JosJis belum diisi di server.",
      };
    }
    if (!/^\d+$/.test(input.supplierCode)) {
      return {
        status: "FAILED",
        errorKind: "FINAL",
        message: "Kode produk JosJis harus berupa angka.",
      };
    }
    const target = josjisTarget(input.account);
    if (!target.user_id) {
      return { status: "FAILED", errorKind: "INVALID_TARGET", message: "ID tujuan kosong." };
    }

    let env: Envelope;
    try {
      env = await request("/order", {
        method: "POST",
        timeoutMs: ORDER_TIMEOUT_MS,
        body: {
          product_id: Number(input.supplierCode),
          ...target,
          reference_id: input.ref,
        },
      });
    } catch (err) {
      return unknownResult(err instanceof Error ? err.name : "REQUEST_FAILED");
    }
    if (!env.success) return rejected(env);
    const order = orderSchema.safeParse(env.data);
    if (!order.success || order.data.reference_id !== input.ref) {
      return unknownResult("UNREADABLE_RESPONSE");
    }
    return orderResult(order.data);
  },

  async getStatus(ref: string): Promise<PurchaseResult> {
    let env: Envelope;
    try {
      env = await request(`/status?reference_id=${encodeURIComponent(ref)}`);
    } catch (err) {
      return unknownResult(err instanceof Error ? err.name : "REQUEST_FAILED");
    }
    if (!env.success) {
      // Cek pertama berjalan minimal 2 menit setelah order, jadi order memang tidak pernah masuk.
      if (env.code === "ORDER_NOT_FOUND") {
        return {
          status: "FAILED",
          errorKind: "TEMPORARY",
          message: "Pesanan tidak pernah diterima JosJis.",
          rawSummary: { code: env.code },
        };
      }
      return unknownResult(env.code);
    }
    const order = orderSchema.safeParse(env.data);
    if (!order.success || order.data.reference_id !== ref) {
      return unknownResult("UNREADABLE_RESPONSE");
    }
    return orderResult(order.data);
  },

  async verifyCallback(rawBody: Buffer, headers: Headers): Promise<SupplierCallbackEvent | null> {
    const key = apiKey();
    const given = headers.get("x-signature")?.trim().toLowerCase() ?? "";
    if (!key || !/^[0-9a-f]{64}$/.test(given)) return null;
    const expected = createHmac("sha256", key).update(rawBody).digest("hex");
    if (!timingSafeEqual(Buffer.from(given, "utf8"), Buffer.from(expected, "utf8"))) return null;

    let json: unknown;
    try {
      json = JSON.parse(rawBody.toString("utf8"));
    } catch {
      return null;
    }
    const parsed = webhookSchema.safeParse(json);
    if (!parsed.success) return null;
    const result = orderResult(parsed.data.data);
    if (result.status === "PENDING") return null;
    return {
      eventId: parsed.data.event_id,
      ref: parsed.data.data.reference_id,
      supplierRef: result.supplierRef,
      status: result.status,
      serial: result.serial,
      errorKind: result.errorKind,
      message: result.message,
      rawSummary: result.rawSummary ?? {},
    };
  },

  async getBalance(): Promise<bigint> {
    return BigInt(balanceSchema.parse((await read("/balance")).data).balance);
  },
};
