import { createHmac } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { josjis, josjisTarget } from "../../apps/web/src/server/fulfillment/josjis";
import { getSupplierAdapter } from "../../apps/web/src/server/fulfillment/registry";

const KEY = "kunci-uji";
const REF = "line1-a1";
const input = {
  ref: REF,
  supplierCode: "12",
  account: { userId: "12345678", zoneId: "1234" },
  costPrice: 23_800n,
};
const order = (over: Record<string, unknown> = {}) => ({
  order_id: "JOS1",
  reference_id: REF,
  status: "pending",
  price: 23800,
  serial_number: null,
  note: null,
  ...over,
});
const ok = (data: unknown, meta?: unknown) => ({
  success: true,
  code: "OK",
  message: "ok",
  data,
  meta,
});
const err = (code: string, errors?: Record<string, string>) => ({
  success: false,
  code,
  message: "gagal",
  errors,
});

const fetchMock = vi.fn();
const reply = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("SUPPLIER_JOSJIS_API_KEY", KEY);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("JosJis — pesanan", () => {
  it("mengirim data sesuai dokumentasi, kunci hanya di header", async () => {
    reply(ok(order()), 201);
    const res = await josjis.purchase(input);
    expect(res).toMatchObject({ status: "PENDING", supplierRef: "JOS1" });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://josjistopup.com/api/v2/order");
    expect(init.headers["X-API-Key"]).toBe(KEY);
    expect(JSON.parse(init.body)).toEqual({
      product_id: 12,
      user_id: "12345678",
      zone_id: "1234",
      reference_id: REF,
    });
  });

  it("memetakan field akun ke user_id dan zone_id", () => {
    expect(josjisTarget({ phone: "0812" })).toEqual({ user_id: "0812" });
    expect(josjisTarget({ server: "Asia", userId: "8001" })).toEqual({
      user_id: "8001",
      zone_id: "Asia",
    });
  });

  it("hasil tidak pasti tidak pernah dianggap gagal (mencegah beli dua kali)", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("t", "TimeoutError"));
    expect((await josjis.purchase(input)).status).toBe("PENDING");
    fetchMock.mockResolvedValueOnce(new Response("<html>502</html>", { status: 502 }));
    expect((await josjis.purchase(input)).status).toBe("PENDING");
    for (const code of ["INTERNAL_ERROR", "REFERENCE_ID_CONFLICT", "KODE_BARU"]) {
      reply(err(code), 500);
      expect((await josjis.purchase(input)).status).toBe("PENDING");
    }
    reply(ok(order({ reference_id: "lain" })), 200);
    expect((await josjis.purchase(input)).status).toBe("PENDING");
  });

  it.each([
    ["INSUFFICIENT_BALANCE", undefined, "BALANCE"],
    ["PRODUCT_UNAVAILABLE", undefined, "TEMPORARY"],
    ["RATE_LIMITED", undefined, "TEMPORARY"],
    ["IP_NOT_ALLOWED", undefined, "TEMPORARY"],
    ["PRODUCT_NOT_FOUND", undefined, "FINAL"],
    ["VALIDATION_ERROR", { user_id: "salah" }, "INVALID_TARGET"],
    ["VALIDATION_ERROR", { product_id: "salah" }, "FINAL"],
  ])("penolakan %s %o → %s", async (code, errors, kind) => {
    reply(err(code, errors), 422);
    expect(await josjis.purchase(input)).toMatchObject({ status: "FAILED", errorKind: kind });
  });

  it("tanpa API key atau kode produk bukan angka: tidak ada request keluar", async () => {
    expect((await josjis.purchase({ ...input, supplierCode: "ml-86" })).errorKind).toBe("FINAL");
    vi.stubEnv("SUPPLIER_JOSJIS_API_KEY", "");
    expect((await josjis.purchase(input)).errorKind).toBe("TEMPORARY");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("JosJis — status, webhook, katalog", () => {
  it("membaca status akhir; gangguan tetap PENDING; tidak ditemukan boleh dicoba lagi", async () => {
    reply(ok(order({ status: "success", serial_number: "RX8" })));
    expect(await josjis.getStatus(REF)).toMatchObject({ status: "SUCCESS", serial: "RX8" });
    for (const status of ["refunded", "canceled"]) {
      reply(ok(order({ status, note: "ID salah" })));
      expect(await josjis.getStatus(REF)).toMatchObject({
        status: "FAILED",
        errorKind: "FINAL",
        message: "ID salah",
      });
    }
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await josjis.getStatus(REF)).status).toBe("PENDING");
    reply(err("RATE_LIMITED"), 429);
    expect((await josjis.getStatus(REF)).status).toBe("PENDING");
    reply(err("ORDER_NOT_FOUND"), 404);
    expect(await josjis.getStatus(REF)).toMatchObject({
      status: "FAILED",
      errorKind: "TEMPORARY",
    });
  });

  it("hanya menerima webhook bertanda tangan benar", async () => {
    const raw = Buffer.from(
      JSON.stringify({
        event: "order.success",
        event_id: "evt_1",
        data: order({ status: "success", serial_number: "RX8" }),
      }),
    );
    const sig = createHmac("sha256", KEY).update(raw).digest("hex");
    const signed = new Headers({ "x-signature": sig });
    expect(await josjis.verifyCallback(raw, signed)).toMatchObject({
      eventId: "evt_1",
      ref: REF,
      status: "SUCCESS",
      serial: "RX8",
    });
    expect(await josjis.verifyCallback(Buffer.concat([raw, Buffer.from(" ")]), signed)).toBeNull();
    expect(await josjis.verifyCallback(raw, new Headers())).toBeNull();
    vi.stubEnv("SUPPLIER_JOSJIS_API_KEY", "");
    const emptySig = createHmac("sha256", "").update(raw).digest("hex");
    expect(await josjis.verifyCallback(raw, new Headers({ "x-signature": emptySig }))).toBeNull();
  });

  it("mengambil semua halaman produk dan saldo; kegagalan dilempar", async () => {
    const item = (id: number, status = "available") => ({
      id,
      name: "86 Diamond",
      category: { id: 1, name: "Mobile Legends" },
      price: 23800,
      status,
    });
    reply(ok([item(12)], { total_pages: 2 }));
    reply(ok([item(13, "closed")], { total_pages: 2 }));
    expect(await josjis.listProducts([])).toEqual([
      {
        supplierCode: "12",
        name: "Mobile Legends 86 Diamond",
        costPrice: 23_800n,
        available: true,
      },
      {
        supplierCode: "13",
        name: "Mobile Legends 86 Diamond",
        costPrice: 23_800n,
        available: false,
      },
    ]);
    reply(ok({ balance: 250000 }));
    expect(await josjis.getBalance()).toBe(250_000n);
    reply(err("INVALID_API_KEY"), 401);
    await expect(josjis.getBalance()).rejects.toThrow("INVALID_API_KEY");
  });

  it("terdaftar dan tetap aktif di production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(getSupplierAdapter("JOSJIS")).toBe(josjis);
    expect(getSupplierAdapter("SANDBOX_FAKE")).toBeNull();
  });
});
