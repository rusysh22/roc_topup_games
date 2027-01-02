import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  countUserOrders,
  getAccountTotals,
  listUserOrderGameOptions,
  listUserOrders,
} from "@/server/account/orders";
import type { Actor } from "@/server/audit";
import { saveAccountSchema } from "@/server/catalog/account-schemas";
import { saveCategory } from "@/server/catalog/categories";
import { saveGame } from "@/server/catalog/games";
import { getProduct } from "@/server/catalog/product";
import { saveSku } from "@/server/catalog/skus";
import { saveNotificationTemplate } from "@/server/cms/notifications";
import { saveCmsPaymentMethod } from "@/server/cms/payment-methods";
import { saveCmsSupplier } from "@/server/cms/suppliers";
import { db } from "@/server/db";
import { dispatchDueOutboxJobs } from "@/server/fulfillment/engine";
import { setSandboxSupplierProducts } from "@/server/fulfillment/sandbox-fake";
import {
  listUserNotifications,
  markAllUserNotificationsRead,
  runPaymentReminders,
  sendTestNotification,
} from "@/server/notifications/service";
import { createOrder } from "@/server/orders/create";
import { processPaymentWebhook } from "@/server/orders/webhook";
import { signSandboxWebhook } from "@/server/payments/sandbox-fake";
import { ForbiddenError } from "@/server/policy";
import {
  getGameReviewsAndRating,
  listCmsReviews,
  type ReviewError,
  saveReviewModeration,
  submitOrderReview,
} from "@/server/reviews/service";
import { postWalletEntry } from "@/server/wallet/ledger";

import { withoutGuard } from "./guards";

let seq = 0;
const uid = () => `b9${Date.now().toString(36)}${(seq++).toString(36)}`;
const tag = uid();

let owner: Actor;
let cs: Actor;
let content: Actor;

let catId = "";
let schemaId = "";
let gameId = "";
let gameSlug = "";
let skuId = "";
let skuCode = "";
let spId = "";
let spCode = "";
let qrisCode = "";
let userId = "";

const createdOrderIds: string[] = [];

beforeAll(async () => {
  const ownerId = `cms-own-${tag}`;
  const csId = `cms-cs-${tag}`;
  const contentId = `cms-cnt-${tag}`;
  await db.cmsUser.createMany({
    data: [
      {
        id: ownerId,
        email: `${ownerId}@example.test`,
        name: "Owner B9",
        role: "OWNER",
        active: true,
      },
      { id: csId, email: `${csId}@example.test`, name: "CS B9", role: "CS", active: true },
      {
        id: contentId,
        email: `${contentId}@example.test`,
        name: "Content B9",
        role: "CONTENT",
        active: true,
      },
    ],
  });
  owner = { id: ownerId, name: "Owner B9", role: "OWNER" };
  cs = { id: csId, name: "CS B9", role: "CS" };
  content = { id: contentId, name: "Content B9", role: "CONTENT" };

  userId = `u-${tag}`;
  await db.user.create({
    data: {
      id: userId,
      name: "Bima Sakti",
      email: `${userId}@example.test`,
      emailVerified: true,
      phone: "6281299997890",
      tier: "COMMON",
    },
  });
  await db.$transaction((tx) =>
    postWalletEntry(tx, {
      userId,
      type: "TOPUP",
      amount: 100_000n,
      refType: "TEST_SEED",
      refId: `seed-${userId}`,
      note: "Saldo B9",
    }),
  );

  const catRes = await saveCategory(owner, null, {
    slug: `cat-${tag}`,
    nameId: `Kategori ${tag}`,
    nameEn: `Category ${tag}`,
    pointRateBp: 100,
    sortOrder: 99,
    active: true,
  });
  if (!catRes.ok) throw new Error(`gagal cat: ${JSON.stringify(catRes.errors)}`);
  catId = catRes.id;

  const schRes = await saveAccountSchema(owner, null, {
    name: `Skema ${tag}`,
    fields: [
      {
        key: "userId",
        labelId: "User ID",
        labelEn: "User ID",
        type: "number",
        regex: "^\\d{5,12}$",
        placeholder: "123456",
        options: "",
      },
    ],
  });
  if (!schRes.ok) throw new Error(`gagal schema: ${JSON.stringify(schRes.errors)}`);
  schemaId = schRes.id;

  gameSlug = `game-${tag}`;
  const gameRes = await saveGame(owner, null, {
    slug: gameSlug,
    categoryId: catId,
    accountSchemaId: schemaId,
    nameId: `Starlight ${tag}`,
    nameEn: `Starlight ${tag}`,
    publisher: "B9 Studio",
    initials: "B9",
    region: "ID",
    deliveryType: "AUTO",
    supportsIdCheck: false,
    termsId: "Syarat B9",
    termsEn: "Terms B9",
    howToId: "Cara B9",
    howToEn: "How B9",
    status: "ACTIVE",
    isHot: false,
    sortOrder: 99,
  });
  if (!gameRes.ok) throw new Error(`gagal game: ${JSON.stringify(gameRes.errors)}`);
  gameId = gameRes.id;

  spCode = `SPB9-${tag.toUpperCase()}`;
  const spRes = await saveCmsSupplier(owner, null, {
    code: spCode,
    name: `Supplier ${tag}`,
    adapter: "SANDBOX_FAKE",
    apiBaseUrl: "",
    secretRef: "SANDBOX_SECRET",
    balance: "5000000",
    lowBalanceThreshold: "100000",
    active: "on",
  });
  if (!spRes.ok) throw new Error(`gagal supplier: ${JSON.stringify(spRes.errors)}`);
  spId = spRes.id;

  skuCode = `SKU-${tag.toUpperCase()}`;
  setSandboxSupplierProducts(spCode, [
    { supplierCode: `${skuCode}-SP`, costPrice: 18_000n, active: true },
  ]);

  const skuRes = await saveSku(owner, null, {
    gameId,
    groupId: null,
    code: skuCode,
    nameId: "100 Crystal",
    nameEn: "100 Crystal",
    baseQty: "100",
    bonusQty: "0",
    pricingMode: "MANUAL",
    roundTo: "100",
    deliveryType: "AUTO",
    bestSeller: false,
    active: "on",
    sortOrder: 1,
    supplierId: spId,
    supplierCode: `${skuCode}-SP`,
    costPrice: "18000",
    tiers: [
      { tier: "COMMON", price: "21000", markupBp: 0, markupFlat: "0" },
      { tier: "RESELLER", price: "20000", markupBp: 0, markupFlat: "0" },
    ],
  });
  if (!skuRes.ok) throw new Error(`gagal sku: ${JSON.stringify(skuRes.errors)}`);
  skuId = skuRes.id;

  qrisCode = `QR-${tag.toUpperCase()}`;
  const pmRes = await saveCmsPaymentMethod(owner, null, {
    code: qrisCode,
    group: "QRIS",
    gateway: "SANDBOX_FAKE",
    nameId: "QRIS B9",
    nameEn: "QRIS B9",
    feeFlat: "0",
    feeBp: "0",
    feePaidBy: "BUYER",
    minAmount: "1000",
    maxAmount: "10000000",
    expiryMinutes: "30",
    sortOrder: "99",
    active: "on",
  });
  if (!pmRes.ok) throw new Error(`gagal method: ${JSON.stringify(pmRes.errors)}`);

  const tplSeeds = [
    {
      event: "ORDER_CREATED",
      channel: "EMAIL" as const,
      nameId: "Order created email",
      subjectId: "Order {invoice}",
      bodyId: "Pay {total} at {payUrl}",
    },
    {
      event: "ORDER_CREATED",
      channel: "WHATSAPP" as const,
      nameId: "Order created WA",
      subjectId: "",
      bodyId: "Hi {nickname}, pay {invoice} ({total}) at {payUrl}",
    },
    {
      event: "PAYMENT_RECEIVED",
      channel: "IN_APP" as const,
      nameId: "Payment received",
      subjectId: "Paid {invoice}",
      bodyId: "{game} {item} {total}",
    },
    {
      event: "ORDER_SUCCESS",
      channel: "IN_APP" as const,
      nameId: "Order success",
      subjectId: "Success {invoice}",
      bodyId: "{game} {item} SN:{serial}",
    },
    {
      event: "ORDER_SUCCESS",
      channel: "EMAIL" as const,
      nameId: "Order success email",
      subjectId: "Done {invoice}",
      bodyId: "Serial: {serial}",
    },
    {
      event: "PAYMENT_REMINDER",
      channel: "WHATSAPP" as const,
      nameId: "Payment reminder",
      subjectId: "",
      bodyId: "Reminder {invoice} {total}",
    },
  ];
  for (const t of tplSeeds) {
    await db.notificationTemplate.upsert({
      where: { event_channel: { event: t.event, channel: t.channel } },
      update: { active: true, subjectId: t.subjectId, bodyId: t.bodyId },
      create: {
        event: t.event,
        channel: t.channel,
        nameId: t.nameId,
        nameEn: t.nameId,
        subjectId: t.subjectId,
        subjectEn: t.subjectId,
        bodyId: t.bodyId,
        bodyEn: t.bodyId,
        active: true,
      },
    });
  }
});

afterAll(async () => {
  setSandboxSupplierProducts(null);
  await db.notificationLog
    .deleteMany({
      where: { OR: [{ orderId: { in: createdOrderIds } }, { userId }] },
    })
    .catch(() => {});
  await db.review
    .deleteMany({ where: { OR: [{ orderId: { in: createdOrderIds } }, { gameId }] } })
    .catch(() => {});
  if (createdOrderIds.length > 0) {
    await db.outboxJob
      .deleteMany({
        where: { OR: createdOrderIds.map((id) => ({ idempotencyKey: { contains: id } })) },
      })
      .catch(() => {});
    await db.order
      .updateMany({ where: { id: { in: createdOrderIds } }, data: { userId: null } })
      .catch(() => {});
    await db.order.deleteMany({ where: { id: { in: createdOrderIds } } }).catch(() => {});
  }
  await db.paymentMethod.deleteMany({ where: { code: qrisCode } }).catch(() => {});
  await db.sku.deleteMany({ where: { id: skuId } }).catch(() => {});
  await db.supplier.deleteMany({ where: { id: spId } }).catch(() => {});
  await db.game.deleteMany({ where: { id: gameId } }).catch(() => {});
  await db.accountSchema.deleteMany({ where: { id: schemaId } }).catch(() => {});
  await db.category.deleteMany({ where: { id: catId } }).catch(() => {});
  await db.user
    .update({ where: { id: userId }, data: { email: `del-${userId}@deleted.test` } })
    .catch(() => {});
});

describe("Batch 09 — Notifications, payment reminders, reviews & account filters", () => {
  it("dispatches ORDER_CREATED, PAYMENT_RECEIVED, ORDER_SUCCESS + IN_APP inbox & enforces review lifecycle + CMS moderation", async () => {
    delete process.env.WA_PROVIDER_URL;

    const created = await createOrder({
      gameSlug,
      skuCode,
      methodCode: qrisCode,
      account: { userId: "99887766" },
      whatsapp: "6281299997890",
      email: `${userId}@example.test`,
      locale: "id",
      idempotencyKey: `b9-order-${tag}-${randomUUID().slice(0, 8)}`,
      ip: "127.0.0.1",
      userId,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const order = await db.order.findUniqueOrThrow({
      where: { invoice: created.invoice },
      select: { id: true, total: true },
    });
    createdOrderIds.push(order.id);

    // 1. Outbox dispatch -> ORDER_CREATED: EMAIL SENT + WHATSAPP NOT_CONFIGURED
    let d1Dispatched = 0;
    for (let i = 0; i < 4; i++) {
      const res = await dispatchDueOutboxJobs();
      d1Dispatched += res.dispatched;
      if (res.dispatched === 0) break;
    }
    expect(d1Dispatched).toBeGreaterThanOrEqual(1);
    const createdLogs = await db.notificationLog.findMany({
      where: { orderId: order.id, event: "ORDER_CREATED" },
    });
    expect(createdLogs.find((l) => l.channel === "EMAIL")?.status).toBe("SENT");
    expect(createdLogs.find((l) => l.channel === "WHATSAPP")?.status).toBe("NOT_CONFIGURED");

    // Tidak boleh review sebelum SUCCESS
    await expect(
      submitOrderReview({
        invoice: created.invoice,
        userId,
        token: created.token,
        rating: 5,
        comment: "Belum selesai",
      }),
    ).rejects.toMatchObject({ code: "NOT_COMPLETED" } satisfies Partial<ReviewError>);

    // 2. Webhook PAID + dispatch fulfill + ORDER_SUCCESS follow-up
    const payRow = await db.payment.findFirstOrThrow({ where: { orderId: order.id } });
    const whBody = Buffer.from(
      JSON.stringify({
        eventId: `ev-b9-${uid()}`,
        gatewayRef: payRow.gatewayRef,
        status: "PAID",
        paidAmount: order.total.toString(),
        paidAt: new Date().toISOString(),
      }),
    );
    await processPaymentWebhook(
      "SANDBOX_FAKE",
      whBody,
      new Headers({ "x-sandbox-signature": signSandboxWebhook(whBody) }),
    );
    for (let i = 0; i < 4; i++) {
      const res = await dispatchDueOutboxJobs();
      if (res.dispatched === 0) break;
    }

    const completed = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(completed.status).toBe("SUCCESS");

    const inbox = await listUserNotifications(userId, 20);
    expect(inbox.some((n) => n.orderId === order.id && n.event === "ORDER_SUCCESS")).toBe(true);
    expect(inbox.some((n) => n.readAt === null)).toBe(true);
    await markAllUserNotificationsRead(userId);
    const afterRead = await listUserNotifications(userId, 20);
    expect(afterRead.every((n) => n.readAt !== null)).toBe(true);

    // 3. Reviews: reject invalid inputs & forbidden token
    await expect(
      submitOrderReview({
        invoice: created.invoice,
        token: "wrong-token",
        rating: 5,
        comment: "Hack",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      submitOrderReview({
        invoice: created.invoice,
        userId,
        rating: 6,
        comment: "Terlalu tinggi",
      }),
    ).rejects.toMatchObject({ code: "INVALID_RATING" });

    const rev = await submitOrderReview({
      invoice: created.invoice,
      userId,
      rating: 5,
      comment: "Top up masuk cepat sekali!",
    });
    expect(rev.authorMask).toBe("Bi***a");

    // Tidak bisa review dua kali
    await expect(
      submitOrderReview({
        invoice: created.invoice,
        userId,
        rating: 4,
        comment: "Duplikat",
      }),
    ).rejects.toMatchObject({ code: "ALREADY_REVIEWED" });

    const prodWithRev = await getProduct(gameSlug, "COMMON");
    expect(prodWithRev?.rating).toEqual({ count: 1, averageX10: 50 });
    expect(prodWithRev?.reviews[0]?.authorMask).toBe("Bi***a");

    // 4. CMS review moderation: CS ditolak, CONTENT boleh balas & sembunyikan
    await expect(listCmsReviews(cs)).rejects.toThrow(ForbiddenError);
    await expect(
      saveReviewModeration(cs, rev.id, { hidden: true, reply: "Coba" }),
    ).resolves.toEqual({ ok: false, errors: { _form: "forbidden" } });

    const modReply = await saveReviewModeration(content, rev.id, {
      hidden: false,
      reply: "Terima kasih atas ulasannya!",
    });
    expect(modReply.ok).toBe(true);
    const withReply = await getGameReviewsAndRating(gameId);
    expect(withReply.reviews[0]?.reply).toBe("Terima kasih atas ulasannya!");

    // Sembunyikan -> count kembali 0
    await saveReviewModeration(content, rev.id, { hidden: true, reply: "Terima kasih" });
    const afterHide = await getGameReviewsAndRating(gameId);
    expect(afterHide.rating).toEqual({ count: 0, averageX10: 0 });
  });

  it("payment reminder triggers only for <=15m AWAITING_PAYMENT orders once, and account order filters work", async () => {
    const now = new Date();
    const soonOrder = await createOrder({
      gameSlug,
      skuCode,
      methodCode: qrisCode,
      account: { userId: "11223344" },
      whatsapp: "6281299997890",
      email: `${userId}@example.test`,
      locale: "id",
      idempotencyKey: `b9-rem-${tag}-${randomUUID().slice(0, 8)}`,
      ip: "127.0.0.1",
      userId,
    });
    expect(soonOrder.ok).toBe(true);
    if (!soonOrder.ok) return;

    const oRow = await db.order.findUniqueOrThrow({ where: { invoice: soonOrder.invoice } });
    createdOrderIds.push(oRow.id);

    // Ubah expiresAt jadi 10 menit lagi -> harus kena runPaymentReminders sekali saja
    await db.order.update({
      where: { id: oRow.id },
      data: { expiresAt: new Date(now.getTime() + 10 * 60_000) },
    });

    const r1 = await runPaymentReminders(now);
    expect(r1.reminded).toBeGreaterThanOrEqual(1);
    const logs1 = await db.notificationLog.count({
      where: { orderId: oRow.id, event: "PAYMENT_REMINDER" },
    });
    expect(logs1).toBe(1);

    // Jalan kedua kali -> tidak duplikat
    await runPaymentReminders(now);
    const logs2 = await db.notificationLog.count({
      where: { orderId: oRow.id, event: "PAYMENT_REMINDER" },
    });
    expect(logs2).toBe(1);

    // Account order filters (ACC-03)
    const pendingList = await listUserOrders(userId, "id", {
      status: "pending",
      gameSlug,
    });
    expect(pendingList.some((o) => o.invoice === soonOrder.invoice)).toBe(true);

    const successList = await listUserOrders(userId, "id", {
      status: "success",
      gameSlug,
    });
    expect(successList.every((o) => o.status === "success")).toBe(true);
    expect(successList.some((o) => o.invoice === soonOrder.invoice)).toBe(false);

    // Angka tab = isi daftar; total hanya dari pesanan berhasil.
    const counts = await countUserOrders(userId, { gameSlug });
    expect(counts.pending).toBe(pendingList.length);
    expect(counts.success).toBe(successList.length);
    expect(counts.all).toBe((await listUserOrders(userId, "id", { gameSlug })).length);
    const before = await getAccountTotals(userId);
    const soon = await db.order.findUniqueOrThrow({ where: { invoice: soonOrder.invoice } });
    await withoutGuard("Order", (tx) =>
      tx.order.update({
        where: { id: soon.id },
        data: { status: "SUCCESS", promoDiscount: 1_500n, pointsDiscount: 500n },
      }),
    );
    const after = await getAccountTotals(userId);
    expect(after.spent - before.spent).toBe(soon.total);
    expect(after.saved - before.saved).toBe(2_000n);
    expect(after.completed - before.completed).toBe(1);
    // Kotak ringkasan membuka daftar yang isinya sama dengan angkanya.
    const savedRows = await listUserOrders(userId, "id", { status: "success", savedOnly: true });
    expect(savedRows.reduce((sum, o) => sum + (o.saved ?? 0n), 0n)).toBe(after.saved);
    const doneRows = await listUserOrders(userId, "id", { status: "success" });
    expect(doneRows.reduce((sum, o) => sum + o.amount, 0n)).toBe(after.spent);
    expect(
      (await listUserOrders(userId, "id", { status: "pending", savedOnly: true })).length,
    ).toBe(0);
    await withoutGuard("Order", (tx) =>
      tx.order.update({
        where: { id: soon.id },
        data: {
          status: soon.status,
          promoDiscount: soon.promoDiscount,
          pointsDiscount: soon.pointsDiscount,
        },
      }),
    );

    const gamesOpts = await listUserOrderGameOptions(userId, "id");
    expect(gamesOpts.some((g) => g.slug === gameSlug)).toBe(true);
  });

  it("CMS notification templates & test send obey RBAC", async () => {
    const tpl = await db.notificationTemplate.findFirstOrThrow({
      where: { event: "ORDER_CREATED", channel: "EMAIL" },
    });

    await expect(
      saveNotificationTemplate(cs, tpl.id, {
        nameId: tpl.nameId,
        nameEn: tpl.nameEn,
        subjectId: tpl.subjectId,
        subjectEn: tpl.subjectEn,
        bodyId: tpl.bodyId,
        bodyEn: tpl.bodyEn,
        active: true,
      }),
    ).resolves.toEqual({ ok: false, errors: { _form: "forbidden" } });
    await expect(sendTestNotification(cs, tpl.id, "uji@rusydani.demo", "id")).rejects.toThrow(
      ForbiddenError,
    );

    const testEmail = await sendTestNotification(content, tpl.id, "uji@rusydani.demo", "id");
    expect(testEmail.status).toBe("SENT");

    const waTpl = await db.notificationTemplate.findFirstOrThrow({
      where: { event: "ORDER_CREATED", channel: "WHATSAPP" },
    });
    const testWa = await sendTestNotification(content, waTpl.id, "6281234567890", "id");
    expect(testWa.status).toBe("NOT_CONFIGURED");
    expect(testWa.error).toBe("WA_PROVIDER_NOT_CONFIGURED");
  });
});
