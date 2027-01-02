import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { Actor } from "@/server/audit";
import { saveAccountSchema } from "@/server/catalog/account-schemas";
import { releaseCmsOrderHold, retryCmsOrderFulfillment } from "@/server/cms/fulfillment-actions";
import { db } from "@/server/db";
import {
  dispatchDueOutboxJobs,
  fulfillOrder,
  processSupplierCallback,
} from "@/server/fulfillment/engine";
import { sandboxFake, signSandboxSupplierCallback } from "@/server/fulfillment/sandbox-fake";
import { createOrder } from "@/server/orders/create";
import {
  expireDueOrders,
  reconcilePendingPayments,
  recoverStuckOrders,
} from "@/server/orders/jobs";
import { PaymentIncompleteError } from "@/server/orders/paid";
import { processPaymentWebhook } from "@/server/orders/webhook";
import {
  sandboxFakeGateway,
  setSandboxGatewayStatus,
  signSandboxWebhook,
} from "@/server/payments/sandbox-fake";
import { getAvailablePoints, postPointEntry } from "@/server/points/ledger";
import { submitRefundRequest } from "@/server/refunds/service";
import { applyForReseller } from "@/server/reseller/service";
import { issueApiKey } from "@/server/reseller/api";
import { getStoreSettings } from "@/server/settings";
import { getWalletBalance, postWalletEntry } from "@/server/wallet/ledger";
import { refundOrderToBalance } from "@/server/wallet/refund";
import { createWalletTopup } from "@/server/wallet/topup";

/**
 * Alur negatif order → bayar → kirim → refund (D-075). Setiap tes meniru satu kejadian nyata yang
 * dulu bisa membuat uang pembeli hilang, item terkirim dua kali, atau dana kembali berlebih.
 */
const ops: Actor = { id: "ops-neg", name: "Ops", role: "OPS" };
const owner: Actor = { id: "own-neg", name: "Owner", role: "OWNER" };
const PRICE = 50_000n;

let seq = 0;
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;
const ref = { game: "", sku: "", qris: "", gameId: "", skuId: "" };

async function makeUser(balance = 0n) {
  const user = await db.user.create({
    data: {
      id: `neg-${uid()}`,
      email: `neg-${uid()}@example.test`,
      name: "Uji Negatif",
      emailVerified: true,
    },
  });
  if (balance > 0n) {
    await db.$transaction((tx) =>
      postWalletEntry(tx, {
        userId: user.id,
        type: "TOPUP",
        amount: balance,
        refType: "TEST",
        refId: uid(),
      }),
    );
  }
  return user;
}

type BuyOpts = Partial<Parameters<typeof createOrder>[0]>;

async function buy(opts: BuyOpts = {}) {
  const res = await createOrder({
    gameSlug: ref.game,
    skuCode: ref.sku,
    methodCode: ref.qris,
    account: { userId: `1${Math.floor(Math.random() * 1e8)}` },
    whatsapp: "",
    email: `tamu-${uid()}@example.test`,
    locale: "id",
    idempotencyKey: `neg-${uid()}-0123456789abcdef`,
    ip: "127.0.0.1",
    ...opts,
  });
  if (!res.ok) throw new Error(res.code);
  const order = await db.order.findUniqueOrThrow({
    where: { invoice: res.invoice },
    include: { payments: true, lines: true },
  });
  return { ...order, token: res.token, gatewayRef: order.payments[0]!.gatewayRef! };
}

async function webhook(
  gatewayRef: string,
  paid: bigint,
  { status = "PAID", eventId = `neg-${uid()}` } = {},
) {
  const raw = Buffer.from(
    JSON.stringify({ eventId, gatewayRef, status, paidAmount: paid.toString() }),
  );
  return processPaymentWebhook(
    "SANDBOX_FAKE",
    raw,
    new Headers({ "x-sandbox-signature": signSandboxWebhook(raw) }),
  );
}

async function expire(orderId: string) {
  await db.order.update({
    where: { id: orderId },
    data: { expiresAt: new Date(Date.now() - 60_000) },
  });
  await expireDueOrders();
}

const statusOf = async (id: string) =>
  (await db.order.findUniqueOrThrow({ where: { id }, select: { status: true } })).status;
const alertOf = (type: string, entityId: string) =>
  db.adminAlert.findFirst({ where: { type, entityId } });

beforeAll(async () => {
  const k = uid();
  const cat = await db.category.create({ data: { slug: `cat-neg-${k}`, nameId: "Uji" } });
  const schema = await saveAccountSchema(owner, null, {
    name: `Skema ${k}`,
    fields: [
      {
        key: "userId",
        labelId: "User ID",
        labelEn: "User ID",
        type: "number",
        regex: "^\\d{1,12}$",
        placeholder: "1",
        options: "",
      },
    ],
  });
  if (!schema.ok) throw new Error(JSON.stringify(schema.errors));
  const game = await db.game.create({
    data: {
      slug: `game-neg-${k}`,
      nameId: "Uji Negatif",
      categoryId: cat.id,
      accountSchemaId: schema.id,
      status: "ACTIVE",
    },
  });
  const sup = await db.supplier.create({
    data: { code: `SUP-NEG-${k}`, name: "Sandbox", adapter: "SANDBOX_FAKE", balance: 10n ** 9n },
  });
  const sku = await db.sku.create({
    data: {
      code: `SKU-NEG-${k}`,
      gameId: game.id,
      nameId: "100 Diamond",
      deliveryType: "AUTO",
      prices: {
        create: [
          { tier: "COMMON", price: PRICE },
          { tier: "RESELLER", price: PRICE },
        ],
      },
      suppliers: { create: { supplierId: sup.id, supplierCode: "x", costPrice: 40_000n } },
    },
  });
  const method = {
    gateway: "SANDBOX_FAKE",
    feeFlat: 0n,
    feeBp: 0,
    feePaidBy: "STORE" as const,
    minAmount: 0n,
    maxAmount: 0n,
    expiryMinutes: 60,
  };
  const qris = await db.paymentMethod.create({
    data: { ...method, code: `QRIS_NEG_${k}`.toUpperCase(), group: "QRIS", nameId: "QRIS" },
  });
  await db.paymentMethod.upsert({
    where: { code: "BALANCE" },
    create: { ...method, code: "BALANCE", group: "BALANCE", nameId: "Saldo" },
    update: { ...method, active: true },
  });
  Object.assign(ref, {
    game: game.slug,
    gameId: game.id,
    sku: sku.code,
    skuId: sku.id,
    qris: qris.code,
  });
  await dispatchDueOutboxJobs();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("pembayaran", () => {
  it("dibayar setelah kedaluwarsa: akun → saldo tepat sekali, tamu → peringatan admin", async () => {
    const user = await makeUser();
    const mine = await buy({ userId: user.id });
    await expire(mine.id);
    expect(await statusOf(mine.id)).toBe("EXPIRED");
    expect(await webhook(mine.gatewayRef, PRICE)).toMatchObject({
      status: "LATE_PAYMENT_CREDITED",
    });
    // Gateway mengirim ulang dengan nomor kejadian lain.
    expect(await webhook(mine.gatewayRef, PRICE)).toMatchObject({
      status: "IGNORED_STATUS_EXPIRED",
    });
    expect(await getWalletBalance(user.id)).toBe(PRICE);
    expect(await statusOf(mine.id)).toBe("EXPIRED");

    const guest = await buy();
    await expire(guest.id);
    expect(await webhook(guest.gatewayRef, PRICE)).toMatchObject({ status: "LATE_PAYMENT" });
    expect(await alertOf("LATE_PAYMENT", guest.id)).toMatchObject({ severity: "CRITICAL" });
  });

  it("dana tanpa pesanan yang dikenal tetap dilaporkan", async () => {
    const gwRef = `SBX-HILANG-${uid()}`;
    expect(await webhook(gwRef, 75_000n)).toMatchObject({ status: "PAYMENT_NOT_FOUND" });
    expect(await alertOf("PAYMENT_UNMATCHED", gwRef)).not.toBeNull();
  });

  it("server mati di tengah webhook: kiriman ulang gateway tetap diproses", async () => {
    const order = await buy();
    const eventId = `mati-${uid()}`;
    await db.webhookEvent.create({
      data: { source: "SANDBOX_FAKE", eventId, payloadHash: "x" },
    });
    expect(await webhook(order.gatewayRef, PRICE, { eventId })).toMatchObject({
      duplicate: false,
      status: "PAID",
    });
    expect(await webhook(order.gatewayRef, PRICE, { eventId })).toMatchObject({ duplicate: true });
  });

  it("kurang bayar: Ops tidak bisa meloloskan, refund hanya sebesar dana yang masuk", async () => {
    const user = await makeUser();
    const order = await buy({ userId: user.id });
    await webhook(order.gatewayRef, 1_000n);
    expect(await statusOf(order.id)).toBe("ON_HOLD");
    await expect(releaseCmsOrderHold(ops, order.id)).rejects.toBeInstanceOf(PaymentIncompleteError);
    await expect(retryCmsOrderFulfillment(ops, order.id)).rejects.toBeInstanceOf(
      PaymentIncompleteError,
    );
    await refundOrderToBalance(owner, order.id, "kurang bayar");
    expect(await getWalletBalance(user.id)).toBe(1_000n);
  });

  it("sebelum menutup pesanan, gateway ditanya dulu", async () => {
    const paid = await buy();
    setSandboxGatewayStatus(paid.gatewayRef, { status: "PAID", paidAmount: PRICE });
    await expire(paid.id);
    expect(await statusOf(paid.id)).toBe("PAID");

    const down = await buy();
    const spy = vi.spyOn(sandboxFakeGateway, "getStatus").mockRejectedValue(new Error("offline"));
    await expire(down.id);
    expect(await statusOf(down.id)).toBe("AWAITING_PAYMENT");
    // Lewat 30 menit dan gateway tetap diam → tutup; pembayaran susulan ditangkap jalur terlambat.
    await expireDueOrders(new Date(Date.now() + 31 * 60_000));
    expect(await statusOf(down.id)).toBe("EXPIRED");
    spy.mockRestore();
  });

  it("gateway bilang lunas tanpa nominal: ditahan, bukan dianggap pas", async () => {
    const order = await buy();
    setSandboxGatewayStatus(order.gatewayRef, { status: "PAID" });
    await reconcilePendingPayments(new Date(Date.now() + 5 * 60_000));
    expect(await statusOf(order.id)).toBe("ON_HOLD");
    await expect(releaseCmsOrderHold(ops, order.id)).rejects.toBeInstanceOf(PaymentIncompleteError);
  });
});

describe("isi saldo & reseller", () => {
  it("isi saldo terlambat dikreditkan, nominal beda dilaporkan, yang lewat waktu ditutup", async () => {
    const user = await makeUser();
    const make = async () => {
      const res = await createWalletTopup({
        userId: user.id,
        methodCode: ref.qris,
        amount: PRICE,
      });
      if (!res.ok) throw new Error(res.code);
      return db.walletTopup.findUniqueOrThrow({ where: { id: res.id } });
    };
    const late = await make();
    await reconcilePendingPayments(new Date(Date.now() + 61 * 60_000));
    expect((await db.walletTopup.findUniqueOrThrow({ where: { id: late.id } })).status).toBe(
      "EXPIRED",
    );
    await webhook(late.gatewayRef!, late.total);
    await webhook(late.gatewayRef!, late.total);
    expect(await getWalletBalance(user.id)).toBe(PRICE);

    const wrong = await make();
    await webhook(wrong.gatewayRef!, late.total - 1n);
    expect(await getWalletBalance(user.id)).toBe(PRICE);
    expect(await alertOf("TOPUP_MISMATCH", wrong.id)).not.toBeNull();
  });

  it("daftar reseller dua klik bersamaan hanya memotong biaya sekali", async () => {
    const { resellerActivationFee: fee } = await getStoreSettings();
    const user = await makeUser(fee * 3n);
    const res = await Promise.all([1, 2, 3].map(() => applyForReseller({ userId: user.id })));
    expect(res.filter((r) => r.ok)).toHaveLength(1);
    expect(await getWalletBalance(user.id)).toBe(fee * 2n);
  });

  it("tagihan reseller yang tidak dibayar tidak memblokir pengajuan baru", async () => {
    const user = await makeUser();
    expect((await applyForReseller({ userId: user.id, methodCode: ref.qris })).ok).toBe(true);
    expect(await applyForReseller({ userId: user.id, methodCode: ref.qris })).toMatchObject({
      code: "PENDING_APPLICATION",
    });
    await reconcilePendingPayments(new Date(Date.now() + 61 * 60_000));
    expect((await applyForReseller({ userId: user.id, methodCode: ref.qris })).ok).toBe(true);
  });

  it("rahasia callback reseller tersimpan terenkripsi", async () => {
    const user = await makeUser();
    await db.user.update({ where: { id: user.id }, data: { tier: "RESELLER" } });
    const key = await issueApiKey(user.id);
    if (!key.ok) throw new Error(key.error);
    const row = await db.resellerApiKey.findUniqueOrThrow({ where: { userId: user.id } });
    expect(row.callbackSecret).toMatch(/^enc:v1:/);
    expect(row.callbackSecret).not.toContain(key.callbackSecret);
  });
});

describe("poin & promo", () => {
  it("memesan tanpa membayar tidak memperpanjang umur poin", async () => {
    const user = await makeUser();
    const soon = new Date(Date.now() + 1_500);
    await db.$transaction((tx) =>
      postPointEntry(tx, {
        userId: user.id,
        type: "EARN",
        points: 100,
        expiresAt: soon,
        refType: "TEST",
        refId: uid(),
      }),
    );
    const order = await buy({ userId: user.id, pointsUsed: 100 });
    await new Promise((r) => setTimeout(r, 1_600));
    await expire(order.id);
    expect(await getAvailablePoints(user.id)).toBe(0);
  });

  it("promo pembeli baru: email yang sama tidak bisa memakai dua kali, termasuk pesanan tertunda", async () => {
    const code = `BARU${uid()}`.toUpperCase();
    await db.promoCode.create({
      data: { code, type: "FLAT", value: 5_000n, newUserOnly: true, descriptionId: "Uji" },
    });
    const email = `Baru-${uid()}@example.test`;
    await buy({ email, promoCode: code });
    await expect(buy({ email: email.toLowerCase(), promoCode: code })).rejects.toThrow(
      "PROMO_NEW_USER_ONLY",
    );
  });

  it("pesanan Rp 0 yang gagal tetap selesai dan kuota promonya kembali", async () => {
    const user = await makeUser(1_000n);
    const code = `GRATIS${uid()}`.toUpperCase();
    const promo = await db.promoCode.create({
      data: { code, type: "FLAT", value: PRICE, descriptionId: "Uji", quotaTotal: 5 },
    });
    const order = await buy({
      userId: user.id,
      methodCode: "BALANCE",
      channel: "API",
      promoCode: code,
      account: { userId: "99900512" },
    });
    expect(order.total).toBe(0n);
    await fulfillOrder(order.id);
    expect(await statusOf(order.id)).toBe("REFUNDED");
    expect((await db.promoCode.findUniqueOrThrow({ where: { id: promo.id } })).quotaUsed).toBe(0);
    expect(await getWalletBalance(user.id)).toBe(1_000n);
  });
});

describe("pengiriman", () => {
  async function paidOrder(opts: BuyOpts = {}) {
    const order = await buy(opts);
    await webhook(order.gatewayRef, PRICE);
    return order;
  }

  it("koneksi putus saat membeli: dicek dulu, tidak dibeli ulang", async () => {
    const order = await paidOrder();
    const spy = vi.spyOn(sandboxFake, "purchase").mockRejectedValue(new Error("ETIMEDOUT"));
    expect((await fulfillOrder(order.id)).status).toBe("PENDING");
    expect((await fulfillOrder(order.id)).status).toBe("ALREADY_PENDING");
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
    const f = await db.fulfillment.findFirstOrThrow({ where: { orderLineId: order.lines[0]!.id } });
    expect(
      await db.outboxJob.findUnique({ where: { idempotencyKey: `chk:${f.id}:0` } }),
    ).not.toBeNull();
  });

  it("dua admin menekan proses ulang bersamaan: supplier hanya dipanggil sekali", async () => {
    const order = await paidOrder({ account: { userId: "99900512" } });
    await fulfillOrder(order.id);
    expect(await statusOf(order.id)).toBe("FAILED");
    const spy = vi.spyOn(sandboxFake, "purchase").mockResolvedValue({ status: "PENDING" });
    await Promise.all([
      fulfillOrder(order.id, { forceRetry: true }),
      fulfillOrder(order.id, { forceRetry: true }),
    ]);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("pesanan lunas yang macet dijalankan lagi", async () => {
    const order = await paidOrder();
    await db.outboxJob.updateMany({
      where: { idempotencyKey: `fulfill:${order.id}` },
      data: { status: "DISPATCHED" },
    });
    const out = await recoverStuckOrders(new Date(Date.now() + 11 * 60_000));
    expect(out.restarted).toBeGreaterThanOrEqual(1);
    expect(await statusOf(order.id)).toBe("SUCCESS");
  });

  it("gangguan database sesaat saat pengiriman: job diulang, item dibeli tepat sekali", async () => {
    const order = await buy();
    await webhook(order.gatewayRef, PRICE);
    const where = { idempotencyKey: `fulfill:${order.id}` };
    const purchase = vi.spyOn(sandboxFake, "purchase");
    const start = new Date(Date.now() + 1_000);
    const sql = (q: string) => db.$executeRawUnsafe(q);
    const fn = `rd_test."test_db_down"`; // skema uji ditulis langsung, lihat guards.ts
    await sql(
      `CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'gangguan uji'; END $$`,
    );
    await sql(
      `CREATE TRIGGER test_db_down BEFORE INSERT ON rd_test."Fulfillment" FOR EACH ROW EXECUTE FUNCTION ${fn}()`,
    );
    try {
      await dispatchDueOutboxJobs(start);
    } finally {
      await sql(`DROP FUNCTION ${fn}() CASCADE`);
    }
    expect(await statusOf(order.id)).toBe("PAID");
    expect(await db.outboxJob.findUniqueOrThrow({ where })).toMatchObject({
      status: "PENDING",
      attempts: 1,
    });

    // Belum waktunya → belum diulang; setelah jedanya lewat → selesai.
    await dispatchDueOutboxJobs(new Date(start.getTime() + 5_000));
    expect(await statusOf(order.id)).toBe("PAID");
    await dispatchDueOutboxJobs(new Date(start.getTime() + 16_000));
    expect(await statusOf(order.id)).toBe("SUCCESS");
    const mine = purchase.mock.calls.filter(([c]) => c.ref.startsWith(order.lines[0]!.id));
    purchase.mockRestore();
    expect(mine).toHaveLength(1);
  });

  it("supplier sukses setelah pesanan direfund: status tetap, admin diberi tahu", async () => {
    const user = await makeUser(PRICE);
    const order = await buy({
      userId: user.id,
      methodCode: "BALANCE",
      channel: "API",
      account: { userId: "99900512" },
    });
    await fulfillOrder(order.id);
    expect(await statusOf(order.id)).toBe("REFUNDED");
    const f = await db.fulfillment.findFirstOrThrow({ where: { orderLineId: order.lines[0]!.id } });
    const raw = Buffer.from(
      JSON.stringify({ eventId: uid(), ref: f.attemptRef, status: "SUCCESS", serial: "SN1" }),
    );
    await processSupplierCallback(
      "SANDBOX_FAKE",
      raw,
      new Headers({ "x-sandbox-signature": signSandboxSupplierCallback(raw) }),
    );
    expect(await statusOf(order.id)).toBe("REFUNDED");
    expect(await alertOf("SUPPLIER_LATE_SUCCESS", order.id)).not.toBeNull();
    expect(await getWalletBalance(user.id)).toBe(PRICE);
  });

  it("tamu tanpa nomor WhatsApp membuktikan diri dengan email pesanan", async () => {
    const order = await paidOrder({ account: { userId: "99900512" } });
    await fulfillOrder(order.id);
    const input = {
      invoice: order.invoice,
      token: order.token,
      reason: "NOT_RECEIVED",
      note: "",
      payoutChannel: "BCA",
      payoutName: "Uji",
      payoutNumber: "1234567890",
    };
    await expect(submitRefundRequest({ ...input, email: "lain@example.test" })).rejects.toThrow(
      "EMAIL_MISMATCH",
    );
    expect(await submitRefundRequest({ ...input, email: order.email.toUpperCase() })).toMatchObject(
      { status: "REQUESTED" },
    );
  });
});

describe("kunci database", () => {
  it("nominal, status akhir, dan baris keuangan tidak bisa diubah atau dihapus", async () => {
    const order = await buy();
    await webhook(order.gatewayRef, PRICE);
    const pay = order.payments[0]!;
    const sql = (q: string) => db.$executeRawUnsafe(q);
    await expect(
      sql(`UPDATE rd_test."Order" SET total = 1 WHERE id = '${order.id}'`),
    ).rejects.toThrow();
    await expect(sql(`DELETE FROM rd_test."Order" WHERE id = '${order.id}'`)).rejects.toThrow();
    await expect(
      sql(`UPDATE rd_test."Payment" SET "paidAmount" = 1 WHERE id = '${pay.id}'`),
    ).rejects.toThrow();
    await expect(
      sql(`UPDATE rd_test."Payment" SET status = 'PENDING' WHERE id = '${pay.id}'`),
    ).rejects.toThrow();
    await expect(sql(`DELETE FROM rd_test."Payment" WHERE id = '${pay.id}'`)).rejects.toThrow();
    await expect(
      sql(`UPDATE rd_test."OrderLine" SET "unitPrice" = 1 WHERE "orderId" = '${order.id}'`),
    ).rejects.toThrow();
    await expect(sql(`TRUNCATE rd_test."WebhookEvent"`)).rejects.toThrow();

    const closed = await buy();
    await expire(closed.id);
    await expect(
      sql(`UPDATE rd_test."Order" SET status = 'SUCCESS' WHERE id = '${closed.id}'`),
    ).rejects.toThrow();
  });
});
