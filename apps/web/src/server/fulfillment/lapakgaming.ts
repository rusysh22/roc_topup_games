import "server-only";

import { isIP } from "node:net";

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
 * Adapter Lapakgaming — API reseller v1.9 (D-058).
 * https://documenter.getpostman.com/view/31010436/2sBYAuRqce
 *
 * - `supplierCode` = `product_code` (mis. `ML78_8-S2`), sama dengan kode di situs lama.
 * - Sama seperti JosJis: hasil tidak pasti → `PENDING`, tidak pernah `FAILED`, supaya mesin
 *   tidak memesan lagi dengan ref baru.
 * - Callback Lapakgaming tidak bertanda tangan. Isinya hanya dianggap pemberitahuan; status
 *   selalu diambil ulang dari API sebelum pesanan diubah.
 */

const ORDER_TIMEOUT_MS = 30_000;
const READ_TIMEOUT_MS = 15_000;
const CATALOG_TIMEOUT_MS = 60_000;
const CATEGORY_TTL_MS = 24 * 3600_000;
/** `attemptRef` buatan mesin: `<cuid>-a<percobaan>`. */
const REF_PATTERN = /^[a-z0-9_-]{8,60}-a\d{1,3}$/i;
/** Negara di akhir kode produk (`…-S10-TH`); tanpa akhiran berarti Indonesia. */
const COUNTRIES = new Set(
  "ae ar at br ca co de es fr gb id it kh mx my nl pe ph pk pl pt ru sa sg th tr us vn".split(" "),
);

const ERROR_KINDS: Record<string, PurchaseErrorKind> = {
  UNAUTHORIZED: "TEMPORARY",
  INVALID_IP_ADDRESS: "TEMPORARY",
  STOCK_NOT_FOUND: "TEMPORARY",
  PRODUCT_EMPTY: "TEMPORARY",
  PROVIDER_NOT_FOUND: "TEMPORARY",
  PROVIDER_INACTIVE: "TEMPORARY",
  INQUIRY_DELAY: "TEMPORARY",
  INSUFFICIENT_BALANCE: "BALANCE",
  USER_ID_EMPTY: "INVALID_TARGET",
  USER_ID_CONTAIN_SPACE: "INVALID_TARGET",
  USER_ID_MAX_LENGTH: "INVALID_TARGET",
  USER_ID_MIN_LENGTH: "INVALID_TARGET",
  ADDITIONAL_ID_EMPTY: "INVALID_TARGET",
  ADDITIONAL_ID_NOT_FOUND: "INVALID_TARGET",
  INVALID_USER_ID_OR_ADDITIONAL_ID: "INVALID_TARGET",
  INQUIRY_ERROR: "INVALID_TARGET",
  // Tidak ada di dokumentasi, tetapi muncul di riwayat situs lama.
  INVALID_USER_ID_FORMAT: "INVALID_TARGET",
  USER_ID_NOT_NUMERIC: "INVALID_TARGET",
  ADDITIONAL_ID_NOT_NUMERIC: "INVALID_TARGET",
  ADDITIONAL_INFORMATION_NOT_FOUND: "INVALID_TARGET",
  PRODUCT_NOT_FOUND: "FINAL",
  CATEGORY_NOT_FOUND: "FINAL",
  NOT_ALLOWED: "FINAL",
  ORDERDETAIL_EMPTY: "FINAL",
  ADDITIONAL_INFORMATION_EMPTY: "FINAL",
  INVALID_COUNT_ORDER_PARAMS: "FINAL",
  END_USER_COUNTRY_NOT_CONFIRMED: "FINAL",
  END_USER_IP_ADDRESS_NOT_ALLOWED: "FINAL",
  DENORM_AMOUNT_EMPTY: "FINAL",
  DENORM_AMOUNT_OUT_OF_RANGE: "FINAL",
};

const envelopeSchema = z.object({ code: z.string(), data: z.unknown().optional() });
type Envelope = z.infer<typeof envelopeSchema>;

const productSchema = z.object({
  code: z.string(),
  name: z.string().catch(""),
  category_code: z.string().optional(),
  price: z.number().nonnegative(),
  status: z.string(),
  group_product_type: z.string().optional(),
});
const productsSchema = z.object({ products: z.array(productSchema) });
const createdSchema = z.object({
  tid: z.string().min(1).max(128),
  total_price: z.number().optional().catch(undefined),
});
const statusSchema = z.object({
  status: z.string(),
  tid: z.string().min(1).max(128),
  transactions: z
    .array(
      z.object({
        note: z.string().nullish().catch(null),
        voucher_code: z.string().nullish().catch(null),
      }),
    )
    .catch([]),
});
const callbackSchema = z.object({
  data: z.object({ tid: z.string().min(1).max(128), reference_id: z.string().regex(REF_PATTERN) }),
});

function secretKey(): string {
  return process.env.SUPPLIER_LAPAKGAMING_SECRET_KEY?.trim() ?? "";
}

function baseUrl(): string {
  return process.env.SUPPLIER_LAPAKGAMING_ENV?.trim() === "development"
    ? "https://dev.lapakgaming.com/api"
    : "https://www.lapakgaming.com/api";
}

async function request(
  path: string,
  init: { body?: unknown; timeoutMs?: number } = {},
): Promise<Envelope> {
  const res = await fetch(`${baseUrl()}${path}`, {
    method: init.body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${secretKey()}`,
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

/** Untuk baca data: kegagalan dilempar agar sinkron tidak dianggap sukses. */
async function read(path: string, timeoutMs?: number): Promise<unknown> {
  if (!secretKey()) throw new Error("API key Lapakgaming belum diisi di server.");
  const env = await request(path, { timeoutMs });
  if (env.code !== "SUCCESS") throw new Error(`Lapakgaming: ${env.code}`.slice(0, 200));
  return env.data;
}

export function lapakCountry(productCode: string): string {
  const suffix = productCode.split("-").at(-1)?.toLowerCase() ?? "";
  return productCode.includes("-") && COUNTRIES.has(suffix) ? suffix : "id";
}

/** IP lokal/privat ditolak supplier, jadi lebih baik tidak dikirim. */
function publicIp(ip: string | undefined): string | undefined {
  if (!ip || isIP(ip) === 0) return undefined;
  const local =
    /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01]))\.|^(::1?$|::ffff:|f[cd]|fe80)/i;
  return local.test(ip) ? undefined : ip;
}

function unknownResult(reason: string, supplierRef?: string): PurchaseResult {
  return {
    status: "PENDING",
    supplierRef,
    message: "Hasil dari Lapakgaming belum pasti, menunggu cek status.",
    rawSummary: { unknown: true, reason: reason.slice(0, 200) },
  };
}

const reasonOf = (err: unknown) => (err instanceof Error ? err.name : "REQUEST_FAILED");

/**
 * Kategori per kode produk dari `/all-products`. Query itu berat, jadi hanya diambil sekali
 * sehari per negara; harga berkala diambil per kategori lewat `/product`.
 */
const categoryCache = new Map<string, { byCode: Map<string, string>; expires: number }>();

async function categoriesFor(country: string, now: number): Promise<Map<string, string>> {
  const key = `${baseUrl()}|${country}`;
  const hit = categoryCache.get(key);
  if (hit && hit.expires > now) return hit.byCode;
  const data = productsSchema.parse(
    await read(`/all-products?country_code=${country}`, CATALOG_TIMEOUT_MS),
  );
  const byCode = new Map(
    data.products.flatMap((p) =>
      p.category_code ? [[p.code.toLowerCase(), p.category_code] as const] : [],
    ),
  );
  categoryCache.set(key, { byCode, expires: now + CATEGORY_TTL_MS });
  return byCode;
}

export const lapakgaming: SupplierAdapter = {
  code: "LAPAKGAMING",
  sandbox: false,
  supportsAccountCheck: false,

  async checkAccount() {
    throw new Error("Cek akun Lapakgaming tidak ada di dokumentasi API.");
  },

  async listProducts(codes: readonly string[]): Promise<SupplierProduct[]> {
    const categories = new Map<string, { country: string; category: string }>();
    const now = Date.now();
    for (const code of codes) {
      const country = lapakCountry(code);
      const category = (await categoriesFor(country, now)).get(code.toLowerCase());
      if (category) categories.set(`${country}|${category}`, { country, category });
    }
    const out: SupplierProduct[] = [];
    for (const { country, category } of categories.values()) {
      const data = productsSchema.parse(
        await read(
          `/product?category_code=${encodeURIComponent(category)}&country_code=${country}`,
        ),
      );
      for (const p of data.products) {
        // Denominasi bebas: harganya per satuan, bukan per paket.
        if (p.group_product_type === "OPEN_DENORM") continue;
        out.push({
          supplierCode: p.code,
          name: p.name,
          costPrice: BigInt(Math.ceil(p.price)),
          available: p.status === "available",
        });
      }
    }
    return out;
  },

  async purchase(input: PurchaseInput): Promise<PurchaseResult> {
    if (!secretKey()) {
      return {
        status: "FAILED",
        errorKind: "TEMPORARY",
        message: "API key Lapakgaming belum diisi di server.",
      };
    }
    const { userId, zoneId, extra } = splitAccount(input.account);
    const customerIp = publicIp(input.customerIp);
    let env: Envelope;
    try {
      env = await request("/order", {
        timeoutMs: ORDER_TIMEOUT_MS,
        body: {
          product_code: input.supplierCode,
          country_code: lapakCountry(input.supplierCode),
          count_order: 1,
          partner_reference_id: input.ref,
          // Voucher tidak memakai ID akun.
          ...(userId && { user_id: userId }),
          ...(zoneId && { additional_id: zoneId }),
          ...(extra && { additional_information: extra }),
          // Wajib untuk game Hoyoverse: IP pembeli, bukan IP server.
          ...(customerIp && { end_user_ip_address: customerIp }),
        },
      });
    } catch (err) {
      return unknownResult(reasonOf(err));
    }

    if (env.code === "SUCCESS") {
      const created = createdSchema.safeParse(env.data);
      if (!created.success) return unknownResult("UNREADABLE_RESPONSE");
      return {
        status: "PENDING",
        supplierRef: created.data.tid,
        rawSummary: { code: env.code, totalPrice: created.data.total_price ?? null },
      };
    }
    // TRANSACTION_EXIST, TIMEOUT, SYSTEM_ERROR, dan kode baru: pesanan mungkin sudah ada.
    const errorKind = ERROR_KINDS[env.code];
    if (!errorKind) return unknownResult(env.code);
    return {
      status: "FAILED",
      errorKind,
      message: `Lapakgaming: ${env.code}`,
      rawSummary: { code: env.code },
    };
  },

  async getStatus(ref: string, supplierRef?: string): Promise<PurchaseResult> {
    const query = supplierRef
      ? `tid=${encodeURIComponent(supplierRef)}`
      : `partner_reference_id=${encodeURIComponent(ref)}`;
    let env: Envelope;
    try {
      env = await request(`/order_status?${query}`);
    } catch (err) {
      return unknownResult(reasonOf(err), supplierRef);
    }
    if (env.code === "TID_NOT_FOUND" && !supplierRef) {
      // Cek pertama minimal 2 menit setelah order: order memang tidak pernah masuk.
      return {
        status: "FAILED",
        errorKind: "TEMPORARY",
        message: "Pesanan tidak pernah diterima Lapakgaming.",
        rawSummary: { code: env.code },
      };
    }
    const parsed = statusSchema.safeParse(env.data);
    if (env.code !== "SUCCESS" || !parsed.success) return unknownResult(env.code, supplierRef);

    const { status, tid, transactions } = parsed.data;
    const note = transactions[0]?.note?.slice(0, 200) ?? "";
    const base = { supplierRef: tid, rawSummary: { supplierStatus: status, note } };
    if (status === "SUCCESS") {
      const voucher = transactions
        .map((t) => t.voucher_code?.trim())
        .filter(Boolean)
        .join(", ");
      return { ...base, status: "SUCCESS", serial: voucher };
    }
    if (status === "REFUNDED") {
      return {
        ...base,
        status: "FAILED",
        errorKind: "FINAL",
        message: note || "Pesanan gagal di Lapakgaming, saldo dikembalikan.",
      };
    }
    return { ...base, status: "PENDING" };
  },

  async verifyCallback(rawBody: Buffer): Promise<SupplierCallbackEvent | null> {
    if (!secretKey()) return null;
    let json: unknown;
    try {
      json = JSON.parse(rawBody.toString("utf8"));
    } catch {
      return null;
    }
    const parsed = callbackSchema.safeParse(json);
    if (!parsed.success) return null;
    const { tid, reference_id: ref } = parsed.data.data;

    // Status diambil dari API dengan ref milik kita, bukan dari isi callback.
    const result = await lapakgaming.getStatus(ref);
    if (result.status === "PENDING" || result.supplierRef !== tid) return null;
    return {
      eventId: `${tid}:${result.status}`,
      ref,
      supplierRef: tid,
      status: result.status,
      serial: result.serial,
      errorKind: result.errorKind,
      message: result.message,
      rawSummary: result.rawSummary ?? {},
    };
  },

  async getBalance(): Promise<bigint> {
    const { balance } = z.object({ balance: z.number() }).parse(await read("/balance"));
    return BigInt(Math.floor(balance));
  },
};
