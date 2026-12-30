import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { splitAccount } from "../../apps/web/src/server/fulfillment/account-target";
import { lapakCountry, lapakgaming } from "../../apps/web/src/server/fulfillment/lapakgaming";
import { getSupplierAdapter } from "../../apps/web/src/server/fulfillment/registry";

const REF = "cmabc12345-a1";
const TID = "RA1784";
const input = {
  ref: REF,
  supplierCode: "ML78_8-S2",
  account: { userId: "12345678", zoneId: "1234" },
  costPrice: 20_000n,
  customerIp: "203.0.113.7",
};
const status = (s: string, over: Record<string, unknown> = {}) => ({
  code: "SUCCESS",
  data: { status: s, tid: TID, transactions: [{ note: "", voucher_code: "", ...over }] },
});

const fetchMock = vi.fn();
const reply = (body: unknown, http = 200) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status: http }));
const urlOf = (call: number) => String(fetchMock.mock.calls[call]![0]);

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("SUPPLIER_LAPAKGAMING_SECRET_KEY", "kunci-uji");
  vi.stubEnv("SUPPLIER_LAPAKGAMING_ENV", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Lapakgaming — pesanan", () => {
  it("mengirim data sesuai dokumentasi", async () => {
    reply({ code: "SUCCESS", data: { tid: TID, total_price: 20000 } });
    expect(await lapakgaming.purchase(input)).toMatchObject({
      status: "PENDING",
      supplierRef: TID,
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://www.lapakgaming.com/api/order");
    expect(init.headers.Authorization).toBe("Bearer kunci-uji");
    expect(JSON.parse(init.body)).toEqual({
      product_code: "ML78_8-S2",
      country_code: "id",
      count_order: 1,
      partner_reference_id: REF,
      user_id: "12345678",
      additional_id: "1234",
      end_user_ip_address: "203.0.113.7",
    });
  });

  it("field game hasil migrasi terbaca tanpa bergantung urutan; IP lokal tidak dikirim", async () => {
    reply({ code: "SUCCESS", data: { tid: TID } });
    await lapakgaming.purchase({
      ...input,
      account: { field3: "Budi", field2: "1234", userId: "12345678" },
      customerIp: "127.0.0.1",
    });
    const sent = JSON.parse(fetchMock.mock.calls[0]![1].body);
    expect(sent).toMatchObject({
      user_id: "12345678",
      additional_id: "1234",
      additional_information: "Budi",
    });
    expect(sent).not.toHaveProperty("end_user_ip_address");
    expect(splitAccount({ server: "Asia", server2: "X", userId: "8" })).toEqual({
      userId: "8",
      zoneId: "Asia",
      extra: "X",
    });
    expect(splitAccount({ phone: "0812" })).toEqual({ userId: "0812", zoneId: "", extra: "" });
  });

  it("negara dibaca dari akhiran kode; mode development memakai server dev", async () => {
    expect(lapakCountry("MLBB17_1AT-S10-TH")).toBe("th");
    expect(lapakCountry("ML78_8-S2")).toBe("id");
    expect(lapakCountry("id")).toBe("id");
    vi.stubEnv("SUPPLIER_LAPAKGAMING_ENV", "development");
    reply({ code: "SUCCESS", data: { tid: TID } });
    await lapakgaming.purchase(input);
    expect(urlOf(0)).toBe("https://dev.lapakgaming.com/api/order");
  });

  it("hasil tidak pasti tidak pernah dianggap gagal", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("t", "TimeoutError"));
    expect((await lapakgaming.purchase(input)).status).toBe("PENDING");
    fetchMock.mockResolvedValueOnce(new Response("<html/>", { status: 502 }));
    expect((await lapakgaming.purchase(input)).status).toBe("PENDING");
    for (const code of ["TIMEOUT", "UNKNOWN_ERROR", "SYSTEM_ERROR", "TRANSACTION_EXIST", "BARU"]) {
      reply({ code, data: null });
      expect((await lapakgaming.purchase(input)).status).toBe("PENDING");
    }
  });

  it.each([
    ["INSUFFICIENT_BALANCE", "BALANCE"],
    ["PRODUCT_EMPTY", "TEMPORARY"],
    ["UNAUTHORIZED", "TEMPORARY"],
    ["INVALID_USER_ID_OR_ADDITIONAL_ID", "INVALID_TARGET"],
    ["PRODUCT_NOT_FOUND", "FINAL"],
  ])("penolakan %s → %s", async (code, errorKind) => {
    reply({ code, data: null });
    expect(await lapakgaming.purchase(input)).toMatchObject({ status: "FAILED", errorKind });
  });
});

describe("Lapakgaming — status, callback, katalog", () => {
  it("cek status memakai tid bila ada, kode voucher menjadi serial", async () => {
    reply(status("SUCCESS", { voucher_code: "VC-1" }));
    expect(await lapakgaming.getStatus(REF, TID)).toMatchObject({
      status: "SUCCESS",
      serial: "VC-1",
    });
    expect(urlOf(0)).toContain(`/order_status?tid=${TID}`);
    reply(status("REFUNDED", { note: "ID salah" }));
    expect(await lapakgaming.getStatus(REF)).toMatchObject({
      status: "FAILED",
      errorKind: "FINAL",
      message: "ID salah",
    });
    expect(urlOf(1)).toContain(`partner_reference_id=${REF}`);
    reply(status("PENDING"));
    expect((await lapakgaming.getStatus(REF)).status).toBe("PENDING");
  });

  it("TID_NOT_FOUND hanya dianggap gagal bila pesanan belum pernah punya tid", async () => {
    reply({ code: "TID_NOT_FOUND", data: null });
    expect(await lapakgaming.getStatus(REF)).toMatchObject({ errorKind: "TEMPORARY" });
    reply({ code: "TID_NOT_FOUND", data: null });
    expect((await lapakgaming.getStatus(REF, TID)).status).toBe("PENDING");
  });

  it("callback palsu tidak dipercaya: status selalu dari API", async () => {
    const body = (over: Record<string, unknown> = {}) =>
      Buffer.from(
        JSON.stringify({
          code: "SUCCESS",
          data: { status: "SUCCESS", tid: TID, reference_id: REF, ...over },
        }),
      );
    const h = new Headers();
    reply(status("PENDING"));
    expect(await lapakgaming.verifyCallback(body(), h)).toBeNull();
    reply(status("SUCCESS"));
    expect(await lapakgaming.verifyCallback(body({ tid: "RA-LAIN" }), h)).toBeNull();
    reply(status("REFUNDED"));
    expect(await lapakgaming.verifyCallback(body(), h)).toMatchObject({
      eventId: `${TID}:FAILED`,
      ref: REF,
      status: "FAILED",
    });
    const calls = fetchMock.mock.calls.length;
    expect(await lapakgaming.verifyCallback(body({ reference_id: "x" }), h)).toBeNull();
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it("harga diambil per kategori; daftar penuh hanya sekali; denominasi bebas dilewati", async () => {
    const p = (code: string, over: Record<string, unknown> = {}) => ({
      code,
      name: "78 Diamond",
      category_code: "ML",
      price: 20000.4,
      status: "available",
      group_product_type: "DEFAULT",
      ...over,
    });
    const page = {
      code: "SUCCESS",
      data: { products: [p("ML78_8-S2"), p("MLX-S1", { group_product_type: "OPEN_DENORM" })] },
    };
    reply(page);
    reply(page);
    const expected = [
      { supplierCode: "ML78_8-S2", name: "78 Diamond", costPrice: 20_001n, available: true },
    ];
    expect(await lapakgaming.listProducts(["ML78_8-S2", "TIDAK-ADA"])).toEqual(expected);
    reply(page);
    expect(await lapakgaming.listProducts(["ML78_8-S2"])).toEqual(expected);
    expect(fetchMock.mock.calls.map((c) => String(c[0]).split("/api")[1])).toEqual([
      "/all-products?country_code=id",
      "/product?category_code=ML&country_code=id",
      "/product?category_code=ML&country_code=id",
    ]);
    reply({ code: "UNAUTHORIZED", data: null }, 401);
    await expect(lapakgaming.getBalance()).rejects.toThrow("UNAUTHORIZED");
  });

  it("terdaftar di production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(getSupplierAdapter("LAPAKGAMING")).toBe(lapakgaming);
  });
});
