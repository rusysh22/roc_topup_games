import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Actor } from "@/server/audit";
import { saveAccountSchema } from "@/server/catalog/account-schemas";
import { saveCategory } from "@/server/catalog/categories";
import { saveGame } from "@/server/catalog/games";
import { saveSku } from "@/server/catalog/skus";
import { listCmsOrders } from "@/server/cms/orders";
import { saveCmsPaymentMethod } from "@/server/cms/payment-methods";
import { db } from "@/server/db";
import { fulfillOrder } from "@/server/fulfillment/engine";
import { createOrder } from "@/server/orders/create";
import { expireDueOrders, reconcilePendingPayments } from "@/server/orders/jobs";
import { getPublicOrderByInvoiceAndToken } from "@/server/orders/queries";
import { InvalidTransitionError, transitionOrder } from "@/server/orders/state-machine";
import { processPaymentWebhook } from "@/server/orders/webhook";
import { setSandboxGatewayStatus, signSandboxWebhook } from "@/server/payments/sandbox-fake";

/**
 * Integrasi Batch 05 (12 §BATCH 05):
 * - 10 order paralel idempoten → tepat 1 order dibuat
 * - Price lock (PRICE_CHANGED)
 * - Webhook palsu ditolak (401), webhook ganda diabaikan
 * - Nominal bayar beda → ON_HOLD
 * - Job kedaluwarsa & rekonsiliasi getStatus
 * - OrderEvent append-only trigger DB
 * - CMS PaymentMethod CRUD izin + masking WA di Pesanan
 */

const owner: Actor = { id: "owner-o5", name: "Owner O5", role: "OWNER" };
const ops: Actor = { id: "ops-o5", name: "Ops O5", role: "OPS" };
const finance: Actor = { id: "fin-o5", name: "Finance O5", role: "FINANCE" };

let seq = 0;
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

let gameSlug = "";
let skuCode = "";
let qrisCode = "";

beforeAll(async () => {
  const cat = await saveCategory(owner, null, {
    slug: `cat-o5-${uid()}`,
    nameId: "Games",
    active: "on",
  });
  if (!cat.ok) throw new Error(JSON.stringify(cat.errors));

  const schema = await saveAccountSchema(owner, null, {
    name: `Schema O5 ${uid()}`,
    fields: [
      {
        key: "userId",
        labelId: "User ID",
        labelEn: "User ID",
        type: "number",
        regex: "^\\d{6,12}$",
        placeholder: "12345678",
        options: "",
      },
      {
        key: "zoneId",
        labelId: "Zone ID",
        labelEn: "Zone ID",
        type: "number",
        regex: "^\\d{3,5}$",
        placeholder: "1234",
        options: "",
      },
    ],
  });
  if (!schema.ok) throw new Error(JSON.stringify(schema.errors));

  gameSlug = `game-o5-${uid()}`;
  const game = await saveGame(owner, null, {
    slug: gameSlug,
    nameId: "Order Test Game",
    categoryId: cat.id,
    accountSchemaId: schema.id,
    deliveryType: "AUTO",
    supportsIdCheck: "on",
    status: "ACTIVE",
  });
  if (!game.ok) throw new Error(JSON.stringify(game.errors));

  const sup = await db.supplier.create({
    data: { code: `SUP-O5-${uid()}`, name: "Sandbox", adapter: "SANDBOX_FAKE" },
  });

  skuCode = `SKU-O5-${uid().toUpperCase()}`;
  const sku = await saveSku(owner, null, {
    code: skuCode,
    gameId: game.id,
    nameId: "172 Diamond",
    deliveryType: "AUTO",
    active: "on",
    pricingMode: "MANUAL",
    roundTo: "100",
    supplierId: sup.id,
    supplierCode: "x-172",
    costPrice: "40000",
    tiers: [
      { tier: "COMMON", price: "46600", markupBp: 0, markupFlat: "0" },
      { tier: "RESELLER", price: "44000", markupBp: 0, markupFlat: "0" },
    ],
  });
  if (!sku.ok) throw new Error(JSON.stringify(sku.errors));

  qrisCode = `QRIS_${uid().toUpperCase()}`;
  const pm = await saveCmsPaymentMethod(owner, null, {
    code: qrisCode,
    group: "QRIS",
    gateway: "SANDBOX_FAKE",
    nameId: "QRIS Sandbox",
    nameEn: "QRIS Sandbox",
    feeFlat: "0",
    feeBp: "70",
    feePaidBy: "BUYER",
    minAmount: "1000",
    maxAmount: "0",
    expiryMinutes: "60",
    sortOrder: "0",
    active: "on",
  });
  if (!pm.ok) throw new Error(JSON.stringify(pm.errors));
});

afterAll(async () => {
  await db.$disconnect();
});

describe("idempotensi & price lock order", () => {
  it("10 request paralel dengan idempotencyKey sama → hanya 1 order dibuat", async () => {
    const key = `parallel-${uid()}-0123456789`;
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        createOrder({
          gameSlug,
          skuCode,
          methodCode: qrisCode,
          account: { userId: "12345678", zoneId: "2345" },
          whatsapp: "6281234567890",
          locale: "id",
          idempotencyKey: key,
          ip: "127.0.0.1",
          expectedTotal: 46_927n,
        }),
      ),
    );

    expect(results.every((r) => r.ok)).toBe(true);
    const invoices = new Set(results.map((r) => (r.ok ? r.invoice : "")));
    const tokens = new Set(results.map((r) => (r.ok ? r.token : "")));
    expect(invoices.size).toBe(1);
    expect(tokens.size).toBe(1);
    expect(await db.order.count({ where: { idempotencyKey: key } })).toBe(1);

    const first = results[0]!;
    if (!first.ok) throw new Error("unexpected");
    const pub = await getPublicOrderByInvoiceAndToken(first.invoice, first.token);
    expect(pub?.total).toBe("46927");
    expect(pub?.payment?.qrString).toContain(first.invoice);
    // Token salah ditolak
    expect(await getPublicOrderByInvoiceAndToken(first.invoice, "salah")).toBeNull();
  });

  it("menolak PRICE_CHANGED bila expectedTotal berbeda", async () => {
    const res = await createOrder({
      gameSlug,
      skuCode,
      methodCode: qrisCode,
      account: { userId: "12345678", zoneId: "2345" },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `price-${uid()}-0123456789`,
      ip: "127.0.0.1",
      expectedTotal: 10_000n,
    });
    expect(res).toEqual({
      ok: false,
      httpStatus: 409,
      code: "PRICE_CHANGED",
      currentTotal: "46927",
    });
  });
});

describe("webhook, ON_HOLD, kedaluwarsa, rekonsiliasi", () => {
  it("menolak webhook signature palsu (401), mengabaikan webhook ganda, menerima pembayaran sah", async () => {
    const created = await createOrder({
      gameSlug,
      skuCode,
      methodCode: qrisCode,
      account: { userId: "12345678", zoneId: "2345" },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `wh-${uid()}-0123456789abcdef`,
      ip: "127.0.0.1",
    });
    if (!created.ok) throw new Error(created.code);

    const order = await db.order.findUniqueOrThrow({
      where: { invoice: created.invoice },
      include: { payments: true },
    });
    const gwRef = order.payments[0]!.gatewayRef!;

    const raw = Buffer.from(
      JSON.stringify({
        eventId: `evt-${uid()}`,
        gatewayRef: gwRef,
        status: "PAID",
        paidAmount: order.total.toString(),
      }),
      "utf8",
    );

    // Signature palsu → 401
    const bad = await processPaymentWebhook(
      "SANDBOX_FAKE",
      raw,
      new Headers({ "x-sandbox-signature": "f".repeat(64) }),
    );
    expect(bad).toEqual({ ok: false, httpStatus: 401, code: "INVALID_SIGNATURE" });

    // Signature sah → PAID + Outbox fulfill
    const sig = signSandboxWebhook(raw);
    const ok1 = await processPaymentWebhook(
      "SANDBOX_FAKE",
      raw,
      new Headers({ "x-sandbox-signature": sig }),
    );
    expect(ok1).toEqual({ ok: true, duplicate: false, status: "PAID" });

    // Webhook ganda dengan eventId sama → diabaikan (duplicate: true)
    const ok2 = await processPaymentWebhook(
      "SANDBOX_FAKE",
      raw,
      new Headers({ "x-sandbox-signature": sig }),
    );
    expect(ok2).toEqual({ ok: true, duplicate: true });

    const updated = await db.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { events: true },
    });
    expect(updated.status).toBe("PAID");
    expect(updated.events.filter((e) => e.toStatus === "PAID")).toHaveLength(1);
    expect(await db.outboxJob.count({ where: { idempotencyKey: `fulfill:${order.id}` } })).toBe(1);
  });

  it("nominal dibayar berbeda dari total → status ON_HOLD", async () => {
    const created = await createOrder({
      gameSlug,
      skuCode,
      methodCode: qrisCode,
      account: { userId: "12345678", zoneId: "2345" },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `hold-${uid()}-0123456789abcdef`,
      ip: "127.0.0.1",
    });
    if (!created.ok) throw new Error(created.code);
    const order = await db.order.findUniqueOrThrow({
      where: { invoice: created.invoice },
      include: { payments: true },
    });
    const raw = Buffer.from(
      JSON.stringify({
        eventId: `evt-${uid()}`,
        gatewayRef: order.payments[0]!.gatewayRef!,
        status: "PAID",
        paidAmount: (order.total + 500n).toString(),
      }),
      "utf8",
    );
    const res = await processPaymentWebhook(
      "SANDBOX_FAKE",
      raw,
      new Headers({ "x-sandbox-signature": signSandboxWebhook(raw) }),
    );
    expect(res).toEqual({ ok: true, duplicate: false, status: "ON_HOLD_AMOUNT_MISMATCH" });
    const after = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(after.status).toBe("ON_HOLD");
  });

  it("job expireDueOrders mengubah order kedaluwarsa jadi EXPIRED & OrderEvent append-only", async () => {
    const created = await createOrder({
      gameSlug,
      skuCode,
      methodCode: qrisCode,
      account: { userId: "12345678", zoneId: "2345" },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `exp-${uid()}-0123456789abcdef`,
      ip: "127.0.0.1",
    });
    if (!created.ok) throw new Error(created.code);

    await db.order.update({
      where: { invoice: created.invoice },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const { expired } = await expireDueOrders();
    expect(expired).toBeGreaterThanOrEqual(1);

    const after = await db.order.findUniqueOrThrow({
      where: { invoice: created.invoice },
      include: { events: true },
    });
    expect(after.status).toBe("EXPIRED");

    // Transisi dari EXPIRED ditolak state machine
    await expect(
      db.$transaction((tx) => transitionOrder(tx, after.id, "PAID", "test")),
    ).rejects.toBeInstanceOf(InvalidTransitionError);

    // OrderEvent tidak bisa di-UPDATE / DELETE (trigger DB)
    const evId = after.events[0]!.id;
    await expect(
      db.orderEvent.update({ where: { id: evId }, data: { type: "TAMPER" } }),
    ).rejects.toThrow();
    await expect(db.orderEvent.delete({ where: { id: evId } })).rejects.toThrow();
  });

  it("reconcilePendingPayments memulihkan status dari getStatus gateway", async () => {
    const created = await createOrder({
      gameSlug,
      skuCode,
      methodCode: qrisCode,
      account: { userId: "12345678", zoneId: "2345" },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `rec-${uid()}-0123456789abcdef`,
      ip: "127.0.0.1",
    });
    if (!created.ok) throw new Error(created.code);

    const order = await db.order.findUniqueOrThrow({
      where: { invoice: created.invoice },
      include: { payments: true },
    });
    const gwRef = order.payments[0]!.gatewayRef!;
    await db.order.update({
      where: { id: order.id },
      data: { createdAt: new Date(Date.now() - 5 * 60_000) },
    });
    setSandboxGatewayStatus(gwRef, { status: "PAID", paidAmount: order.total, paidAt: new Date() });
    try {
      const rec = await reconcilePendingPayments();
      expect(rec.updated).toBeGreaterThanOrEqual(1);
      const after = await db.order.findUniqueOrThrow({ where: { id: order.id } });
      expect(after.status).toBe("PAID");
    } finally {
      setSandboxGatewayStatus(gwRef, null);
    }
  });
});

describe("CMS izin metode bayar & masking WA pesanan", () => {
  it("non-Owner ditolak mengubah PaymentMethod; Finance melihat WA tersamar", async () => {
    const denied = await saveCmsPaymentMethod(ops, null, {
      code: `OPS_${uid().toUpperCase()}`,
      group: "QRIS",
      gateway: "SANDBOX_FAKE",
      nameId: "Blocked",
      feeFlat: "0",
      feeBp: "0",
      feePaidBy: "BUYER",
      minAmount: "1000",
      maxAmount: "0",
      expiryMinutes: "60",
      sortOrder: "0",
      active: "on",
    });
    expect(denied).toEqual({ ok: false, errors: { _form: "forbidden" } });

    const finOrders = await listCmsOrders(finance);
    expect(finOrders.rows.length).toBeGreaterThan(0);
    expect(finOrders.rows[0]!.phone).toContain("•••");

    const opsOrders = await listCmsOrders(ops);
    expect(opsOrders.rows[0]!.phone).not.toContain("•••");
  });
});

describe("batas beli mingguan & game login (D-055, D-056)", () => {
  const makeUser = (over: { internal?: boolean } = {}) =>
    db.user.create({
      data: {
        id: `u-lim-${uid()}`,
        name: "Pembeli Promo",
        email: `lim-${uid()}@example.test`,
        emailVerified: true,
        tier: "COMMON",
        ...over,
      },
    });
  const buy = (userId: string | undefined, gameId: string, zoneId = "2345", key?: string) =>
    createOrder({
      gameSlug,
      skuCode,
      methodCode: qrisCode,
      account: { userId: gameId, zoneId },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: key ?? `limit-${uid()}-0123456789`,
      ip: "127.0.0.1",
      userId,
    });

  beforeAll(async () => {
    await db.sku.update({ where: { code: skuCode }, data: { weeklyLimit: 1 } });
  });
  afterAll(async () => {
    await db.sku.update({ where: { code: skuCode }, data: { weeklyLimit: 0 } });
  });

  it("tamu wajib masuk; satu akun dan satu ID game hanya sekali seminggu", async () => {
    expect(await buy(undefined, "70000001")).toMatchObject({ ok: false, code: "LOGIN_REQUIRED" });
    const [a, b] = [await makeUser(), await makeUser()];
    const first = await buy(a.id, "70000001");
    expect(first.ok).toBe(true);
    // Akun sama, ID game lain.
    expect(await buy(a.id, "70000002")).toMatchObject({ ok: false, code: "WEEKLY_LIMIT" });
    // Akun baru, ID game sama (zona diganti & nol di depan tidak mengakali).
    expect(await buy(b.id, "70000001")).toMatchObject({ ok: false, code: "WEEKLY_LIMIT" });
    expect(await buy(b.id, "070000001", "9999")).toMatchObject({ code: "WEEKLY_LIMIT" });
    expect((await buy(b.id, "70000003")).ok).toBe(true);
  });

  it("order kedaluwarsa atau minggu lalu tidak memakai jatah", async () => {
    const user = await makeUser();
    const first = await buy(user.id, "70000011");
    if (!first.ok) throw new Error("unexpected");
    await db.$transaction(async (tx) => {
      const o = await tx.order.findUniqueOrThrow({ where: { invoice: first.invoice } });
      await transitionOrder(tx, o.id, "EXPIRED", "test");
    });
    const second = await buy(user.id, "70000011");
    if (!second.ok) throw new Error("unexpected");
    expect(await buy(user.id, "70000011")).toMatchObject({ code: "WEEKLY_LIMIT" });
    await db.order.update({
      where: { invoice: second.invoice },
      data: { createdAt: new Date(Date.now() - 8 * 86_400_000) },
    });
    expect((await buy(user.id, "70000011")).ok).toBe(true);
  });

  it("8 permintaan bersamaan: tepat satu order; kunci idempoten sama tetap satu jawaban", async () => {
    const user = await makeUser();
    const results = await Promise.all(Array.from({ length: 8 }, () => buy(user.id, "70000021")));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const other = await makeUser();
    const key = `limit-same-${uid()}-0123456789`;
    const same = await Promise.all(
      Array.from({ length: 5 }, () => buy(other.id, "70000022", "2345", key)),
    );
    expect(same.every((r) => r.ok)).toBe(true);
    expect(new Set(same.map((r) => (r.ok ? r.invoice : ""))).size).toBe(1);
  });

  it("order akun internal ditandai, dan game login masuk antrean manual dengan nomor WA admin", async () => {
    const user = await makeUser({ internal: true });
    const res = await buy(user.id, "70000031");
    if (!res.ok) throw new Error("unexpected");
    const order = await db.order.findUniqueOrThrow({ where: { invoice: res.invoice } });
    expect(order.internal).toBe(true);

    expect(
      (await getPublicOrderByInvoiceAndToken(res.invoice, res.token))?.loginWhatsapp,
    ).toBeNull();
    await db.game.update({ where: { slug: gameSlug }, data: { loginViaWhatsapp: true } });
    try {
      expect(
        typeof (await getPublicOrderByInvoiceAndToken(res.invoice, res.token))?.loginWhatsapp,
      ).toBe("string");
      await db.$transaction((tx) => transitionOrder(tx, order.id, "PAID", "test"));
      // SKU-nya AUTO, tetapi game login tidak pernah dikirim ke supplier.
      expect((await fulfillOrder(order.id)).status).toBe("MANUAL_QUEUE");
      expect(await db.fulfillment.count({ where: { orderLine: { orderId: order.id } } })).toBe(0);
    } finally {
      await db.game.update({ where: { slug: gameSlug }, data: { loginViaWhatsapp: false } });
    }
  });
});
