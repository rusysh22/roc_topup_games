import { describe, expect, it } from "vitest";

import { readLegacyDumpLines } from "../../apps/web/src/lib/migration/legacy-dump";
import {
  htmlToText,
  mapForm,
  mapOrder,
  mapSku,
  mapUsers,
  safeAccountData,
  toRupiah,
} from "../../apps/web/src/lib/migration/legacy-map";

const form = (fields: object[]) => mapForm(JSON.stringify(fields));
const ML = form([
  { name: "id", type: "input", subtype: "number", placeholder: "User ID" },
  { name: "other_id", type: "input", subtype: "number", placeholder: "Zone ID" },
]);
const WUWA = form([
  { name: "id", type: "input", subtype: "number", placeholder: "User ID" },
  {
    name: "other_id",
    type: "select",
    placeholder: "Pilih Server",
    options: [{ value: "SEA" }, { value: "Asia" }],
  },
]);
const LOGIN = form([
  { name: "id", type: "input", subtype: "text", placeholder: "Username/Email" },
  { name: "other_id", type: "input", subtype: "text", placeholder: "Password" },
]);

describe("pembaca dump", () => {
  it("membaca kutip, escape, NULL, dan titik koma di dalam teks; tabel lain dilewati", async () => {
    const t = await readLegacyDumpLines(
      [
        "CREATE TABLE `a` (",
        "  `id` int NOT NULL,",
        "  `nama` text,",
        "  `harga` text,",
        "  PRIMARY KEY (`id`)",
        ");",
        String.raw`INSERT INTO ${"`a`"} VALUES (1,'O\'Neil; (x), ''y''\nbaris',NULL),`,
        "(2,'','10000.50');",
        "CREATE TABLE `b` (",
        "  `id` int",
        ");",
        "INSERT INTO `b` VALUES (1);",
      ],
      ["a"],
    );
    expect(t).toEqual({
      a: [
        { id: "1", nama: "O'Neil; (x), 'y'\nbaris", harga: null },
        { id: "2", nama: "", harga: "10000.50" },
      ],
    });
  });

  it("menolak dump yang terpotong", async () => {
    await expect(
      readLegacyDumpLines(
        ["CREATE TABLE `a` (", "  `id` int", ");", "INSERT INTO `a` VALUES (1),"],
        ["a"],
      ),
    ).rejects.toThrow("terpotong");
  });
});

describe("uang & teks", () => {
  it("membulatkan desimal lama ke Rupiah bulat tanpa float", () => {
    expect(toRupiah("10000.49")).toBe(10000n);
    expect(toRupiah("99901.50")).toBe(99902n);
    expect(toRupiah("-3")).toBe(-3n);
    expect(toRupiah("1e5")).toBeNull();
  });
  it("membuang gaya dan tag HTML", () => {
    expect(htmlToText("<style>h1{}</style><p>Cara <b>beli</b></p><br>A &amp; B")).toBe(
      "Cara beli\nA & B",
    );
  });
});

describe("data akun game: kata sandi tidak pernah ikut", () => {
  it("menyimpan ID, zona, dan server yang dikenal", () => {
    expect(safeAccountData("12345678|2345", ML)).toEqual({ userId: "12345678", field2: "2345" });
    expect(safeAccountData("123456789|SEA", WUWA)).toEqual({
      userId: "123456789",
      server: "SEA",
    });
  });
  it.each([
    ["formulir login", "budi|Rahasia123", LOGIN],
    ["tanpa formulir", "budi|Rahasia123", null],
    ["kolom lebih banyak dari formulir", "123456|2345|Rahasia123", ML],
    ["email di kolom pertama", "budi@x.test|2345", ML],
  ])("%s → kosong", (_n, raw, f) => {
    expect(safeAccountData(raw, f)).toEqual({});
  });
  it("teks bebas di kolom angka atau pilihan dibuang", () => {
    expect(safeAccountData("12345678|Rahasia123", ML)).toEqual({ userId: "12345678" });
    expect(safeAccountData("123456789|Rahasia123", WUWA)).toEqual({ userId: "123456789" });
  });
});

describe("produk", () => {
  const sku = (h: string, s: string, g: string, p: string, a: string) =>
    mapSku({ harga: h, harga_silver: s, harga_gold: g, harga_pro: p, harga_asli: a, status: "1" });
  it("harga publik = member; harga bermasalah dinonaktifkan", () => {
    const ok = sku("1000", "990", "980", "970", "900");
    expect(ok).toMatchObject({ active: true, problem: "" });
    expect(ok.prices).toEqual({ COMMON: 1000n, RESELLER: 970n });
    // Harga Silver & Gold lama tidak dipakai lagi, jadi urutannya tidak berpengaruh.
    expect(sku("1000", "990", "960", "970", "900").problem).toBe("");
    expect(sku("1000", "990", "980", "1010", "900")).toMatchObject({
      active: false,
      problem: "TIER_ORDER",
    });
    expect(sku("1000", "1000", "1000", "890", "900").problem).toBe("BELOW_COST");
    expect(sku("0", "0", "0", "0", "900").problem).toBe("PRICE");
  });
  it("promo 1157 tetap aktif di bawah modal dengan batas mingguan (D-056)", () => {
    const row = { harga: "29292", harga_pro: "29292", harga_asli: "30682", status: "1" };
    expect(mapSku({ ...row, id: "1157" })).toMatchObject({
      active: true,
      problem: "",
      weeklyLimit: 1,
    });
    expect(mapSku({ ...row, id: "1158" })).toMatchObject({ active: false, weeklyLimit: 0 });
  });
});

describe("pengguna & pesanan", () => {
  const user = { nama: "Ani", email: "ani@x.test", ponsel: "0812345678", saldo: "5", poin: "0" };
  it("menahan akun yang dikecualikan dan mengosongkan nomor tidak sah", () => {
    const res = mapUsers(
      [
        { ...user, id: "5", level: "member" },
        { ...user, id: "7", level: "gold", ponsel: "12345" },
        { ...user, id: "8", level: "member" },
      ],
      new Set(["5"]),
    );
    expect(res.rows.map((r) => [r.legacyId, r.phone, r.tier])).toEqual([["7", "", "RESELLER"]]);
    expect(res.phonesCleared).toBe(1);
    expect(res.errors).toEqual([{ legacyId: "8", field: "email duplikat" }]);
  });
  it("level lama: member/admin/silver → Common, gold/pro → Reseller", () => {
    const levels = ["member", "admin", "silver", "gold", "pro"];
    const res = mapUsers(
      levels.map((level, i) => ({ ...user, id: `10${i}`, email: `u${i}@x.test`, level })),
      new Set(),
    );
    expect(res.rows.map((r) => r.tier)).toEqual([
      "COMMON",
      "COMMON",
      "COMMON",
      "RESELLER",
      "RESELLER",
    ]);
  });
  it("akun internal ikut dengan saldo & poin 0 (D-054)", () => {
    const res = mapUsers(
      [{ ...user, id: "20", level: "pro", saldo: "900000", poin: "50" }],
      new Set(),
    );
    expect(res.rows[0]).toMatchObject({ internal: true, balance: 0n, points: 0 });
  });
  it("akun internal tanpa email sah tetap ikut dengan alamat pengganti, akun lain ditolak", () => {
    const password = `$2y$10$${"a".repeat(53)}`;
    const res = mapUsers(
      [
        { ...user, id: "20", level: "member", email: "BOT TOKO", password },
        { ...user, id: "21", level: "member", email: "BOT TOKO", password },
      ],
      new Set(),
    );
    expect(res.rows).toHaveLength(1);
    expect(res.rows[0]).toMatchObject({
      legacyId: "20",
      email: "internal-20@legacy.invalid",
      passwordHash: null,
    });
    expect(res.errors).toEqual([{ legacyId: "21", field: "email" }]);
  });

  const order = {
    id: "1",
    id_user: "7",
    id_kategori: "3",
    id_layanan: "9",
    nama_kategori: "ML",
    nama_layanan: "86 Diamonds",
    kontak: "0812345678",
    harga: "10000.60",
    keuntungan: "500",
    metode_pembayaran: "2",
    invoice: "ORD123456",
    tanggal: "2026-12-01 10:00:00",
  };
  const ctx = { excluded: new Set(["5"]), asOf: new Date("2026-12-27T00:00:00+07:00") };
  it("memetakan status dan melewati yang tidak boleh masuk", () => {
    expect(mapOrder({ ...order, status: "success" }, ctx)).toMatchObject({
      status: "SUCCESS",
      total: 10001n,
      cost: 9501n,
      phone: "62812345678",
      createdAt: new Date("2026-12-01T03:00:00Z"),
    });
    expect(mapOrder({ ...order, status: "pending" }, ctx)).toMatchObject({ status: "CANCELLED" });
    expect(mapOrder({ ...order, status: "pending", tanggal: "2026-12-26 23:00:00" }, ctx)).toBe(
      "IN_PROGRESS",
    );
    expect(mapOrder({ ...order, status: "processing" }, ctx)).toBe("IN_PROGRESS");
    expect(mapOrder({ ...order, status: "success", id_user: "5" }, ctx)).toBe("EXCLUDED_USER");
    expect(
      mapOrder({ ...order, status: "success", id_user: "20" }, { ...ctx, excluded: new Set() }),
    ).toMatchObject({ legacyUserId: "20", internal: true });
    expect(mapOrder({ ...order, status: "success", id_kategori: "0" }, ctx)).toBe("NOT_PRODUCT");
    expect(mapOrder({ ...order, status: "aneh" }, ctx)).toBe("INVALID");
  });
});
