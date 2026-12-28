import { describe, expect, it } from "vitest";

import type { LegacyTables } from "@/lib/migration/legacy-dump";
import { mapUsers } from "@/lib/migration/legacy-map";
import { listUserOrders } from "@/server/account/orders";
import type { Actor } from "@/server/audit";
import { getMethodReport, getProfitReport, getSalesReport } from "@/server/cms/reports";
import { db } from "@/server/db";
import { importCatalog, planCatalog } from "@/server/migration/legacy-catalog";
import { importLegacyUsers } from "@/server/migration/legacy-import";
import { importOrders, planOrders, reconcileOrders } from "@/server/migration/legacy-orders";
import { expireDueOrders } from "@/server/orders/jobs";

/** D-050: katalog → pengguna → riwayat pesanan dari dump MapleCGG (data karangan). */

const owner: Actor = { id: "owner-mig", name: "Owner Tes", role: "OWNER" };

const layanan = (id: string, status: string, harga: string) => ({
  id,
  id_kategori: "901",
  id_provider: "10",
  id_oid: `P${id}`,
  id_jenis_layanan: "0",
  nama: `${id} Diamonds`,
  harga,
  harga_silver: harga,
  harga_gold: harga,
  harga_pro: harga,
  harga_asli: "9000",
  status,
});
const pesanan = (id: string, over: Record<string, string> = {}) => ({
  id,
  id_user: "907",
  id_kategori: "901",
  id_layanan: "9001",
  nama_kategori: "Uji Legends",
  nama_layanan: "Nama saat dibeli",
  kontak: "081200009907",
  data: "12345678|2345",
  harga: "10000.60",
  keuntungan: "500",
  metode_pembayaran: "2",
  invoice: `ORD90000${id}`,
  status: "success",
  tanggal: "2026-12-01 10:00:00",
  ...over,
});
const field = (name: string, placeholder: string, subtype = "number") => ({
  name,
  type: "input",
  subtype,
  placeholder,
});

const tables: LegacyTables = {
  jenis: [
    { id: "1", nama: "Games", status: "1" },
    { id: "3", nama: "Login", status: "1" },
  ],
  jenis_layanan: [{ id: "0", nama: "Top Up" }],
  provider: [{ id: "10", nama: "Pemasok Uji" }],
  metode_pembayaran: [{ id: "2", nama: "Saldo", jenis_pembayaran: "0" }],
  tipe_form: [
    { id: "2", nama: "ML", fields: JSON.stringify([field("id", "User ID"), field("z", "Zone")]) },
    {
      id: "16",
      nama: "Login",
      fields: JSON.stringify([field("id", "Email", "text"), field("p", "Password", "text")]),
    },
  ],
  kategori: [
    { id: "901", id_jenis: "1", nama: "Uji Legends", status: "1", tipe_form: "2" },
    { id: "902", id_jenis: "3", nama: "LOGIN Uji", status: "1", tipe_form: "16" },
  ],
  layanan: [
    layanan("9001", "1", "10000"),
    layanan("9002", "1", "8000"),
    layanan("1157", "1", "8000"),
  ],
  users: [
    { id: "907", nama: "Ani", email: "ani-907@example.test", ponsel: "081200009907" },
    { id: "20", nama: "Bot", email: "bot-905@example.test", ponsel: "081200009905" },
  ].map((u) => ({ ...u, saldo: "2500", poin: "0", level: "gold", password: "" })),
  pesanan: [
    pesanan("1"),
    pesanan("2", { id_layanan: "777", status: "refund" }),
    pesanan("3", { id_kategori: "902", data: "budi@x.test|Rahasia123" }),
    pesanan("4", { id_user: "20" }),
    pesanan("5", { id_user: "0", status: "not_paid", tanggal: "2026-11-01 10:00:00" }),
    pesanan("6", { status: "processing" }),
    pesanan("7", { id_kategori: "0", nama_kategori: "Topup Saldo" }),
  ],
};

async function run() {
  const excluded = new Set<string>();
  const catalog = planCatalog(tables);
  const users = mapUsers(tables.users!, excluded);
  const orders = planOrders(tables, catalog, excluded);
  await importCatalog(catalog);
  await importLegacyUsers(users.rows, { apply: true });
  const user = await db.user.findUniqueOrThrow({ where: { email: "ani-907@example.test" } });
  const bot = await db.user.findUniqueOrThrow({ where: { email: "bot-905@example.test" } });
  const res = await importOrders(
    tables,
    orders,
    new Map([
      ["907", user],
      ["20", bot],
    ]),
  );
  return { orders, res, user };
}

describe("migrasi MapleCGG", () => {
  it("menulis sekali, cocok dengan dump, dan aman diulang", async () => {
    const first = await run();
    expect(first.res).toEqual({ created: 5, existing: 0 });
    expect(first.orders.skipped).toEqual({
      EXCLUDED_USER: 0,
      NOT_PRODUCT: 1,
      IN_PROGRESS: 1,
      INVALID: 0,
    });
    const second = await run();
    expect(second.res).toEqual({ created: 0, existing: 5 });
    expect((await reconcileOrders(second.orders)).matches).toBe(true);

    expect(first.user.tier).toBe("RESELLER");
    const wallet = await db.walletAccount.findUniqueOrThrow({ where: { userId: first.user.id } });
    expect(wallet.balance).toBe(2500n);
  });

  it("akun internal: saldo Rp0, riwayat ada, tidak masuk laporan omzet (D-054)", async () => {
    const bot = await db.user.findUniqueOrThrow({
      where: { email: "bot-905@example.test" },
      include: { wallet: true },
    });
    expect(bot.internal).toBe(true);
    expect(bot.wallet?.balance ?? 0n).toBe(0n);
    expect(await listUserOrders(bot.id, "id")).toHaveLength(1);

    const range = { from: "2026-12-01", to: "2026-12-01" };
    // Sukses 1 Des: ORD900001 & ORD900003 milik pelanggan; ORD900004 milik akun internal.
    expect((await getSalesReport(owner, range)).totals).toMatchObject({
      totalSuccess: 2,
      totalRevenue: 20_002n,
    });
    expect((await getProfitReport(owner, range)).totals.totalRevenue).toBe(20_002n);
    expect((await getMethodReport(owner, range)).totals.count).toBe(3);
  });

  it("game login ikut dijual lewat WhatsApp; SKU rugi nonaktif kecuali promo 1157", async () => {
    const games = await db.game.findMany({
      where: { id: { in: ["legacy_game_901", "legacy_game_902"] } },
      orderBy: { id: "asc" },
    });
    expect(games.map((g) => g.status)).toEqual(["DRAFT", "DRAFT"]);
    expect(games.map((g) => g.loginViaWhatsapp)).toEqual([false, true]);
    expect(games[1]).toMatchObject({ deliveryType: "MANUAL", accountSchemaId: null });
    expect(await db.sku.findUnique({ where: { code: "MCGG-1157" } })).toMatchObject({
      active: true,
      weeklyLimit: 1,
      allowBelowCost: true,
    });
    expect(await db.sku.findUnique({ where: { code: "MCGG-9002" } })).toMatchObject({
      active: false,
      inactiveReason: "LOSS_GUARD",
    });
  });

  it("pelanggan melihat riwayatnya dengan nama saat dibeli, tanpa kata sandi tersimpan", async () => {
    const user = await db.user.findUniqueOrThrow({ where: { email: "ani-907@example.test" } });
    const list = await listUserOrders(user.id, "id");
    expect(list.map((o) => [o.invoice, o.status, o.item, o.amount])).toEqual(
      expect.arrayContaining([
        ["ORD900001", "success", "Nama saat dibeli", 10001n],
        ["ORD900002", "refunded", "Nama saat dibeli", 10001n],
        ["ORD900003", "success", "Nama saat dibeli", 10001n],
      ]),
    );
    const login = await db.orderLine.findUniqueOrThrow({ where: { id: "legacy_line_3" } });
    expect(login.accountData).toEqual({});
    const order = await db.order.findUniqueOrThrow({ where: { invoice: "ORD900001" } });
    expect(order).toMatchObject({ phone: "6281200009907", channel: "LEGACY", paidAt: null });
  });

  it("job otomatis tidak menyentuh pesanan lama", async () => {
    const before = await db.outboxJob.count();
    await expireDueOrders();
    expect(await db.outboxJob.count()).toBe(before);
    const o = await db.order.findUniqueOrThrow({ where: { invoice: "ORD900005" } });
    expect(o.status).toBe("CANCELLED");
    expect(await db.notificationLog.count({ where: { orderId: o.id } })).toBe(0);
  });
});
