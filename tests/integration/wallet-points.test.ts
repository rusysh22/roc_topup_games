import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Actor } from "@/server/audit";
import { saveAccountSchema } from "@/server/catalog/account-schemas";
import { saveCategory } from "@/server/catalog/categories";
import { saveGame } from "@/server/catalog/games";
import { getProduct } from "@/server/catalog/product";
import { saveSku } from "@/server/catalog/skus";
import { saveCmsPaymentMethod } from "@/server/cms/payment-methods";
import { saveCmsSupplier } from "@/server/cms/suppliers";
import type { Tier } from "@/server/catalog/pricing";
import { db } from "@/server/db";
import { fulfillOrder } from "@/server/fulfillment/engine";
import { retryCmsOrderFulfillment } from "@/server/cms/fulfillment-actions";
import { setSandboxSupplierProducts } from "@/server/fulfillment/sandbox-fake";
import { createOrder } from "@/server/orders/create";
import { expireDueOrders } from "@/server/orders/jobs";
import { processPaymentWebhook } from "@/server/orders/webhook";
import { signSandboxWebhook } from "@/server/payments/sandbox-fake";
import { expireDuePoints, getAvailablePoints, postPointEntry } from "@/server/points/ledger";
import { ForbiddenError } from "@/server/policy";
import { getPublicOrderByInvoiceAndToken } from "@/server/orders/queries";
import { deriveOrderToken, hashOrderToken } from "@/server/orders/tokens";
import { RefundApprovedError } from "@/server/refunds/settle";
import {
  approveRefundRequest,
  getCmsRefund,
  getRefundSummary,
  payRefundRequest,
  rejectRefundRequest,
  startRefundReview,
  submitRefundRequest,
} from "@/server/refunds/service";
import { countUserOrders, getAccountTotals, listUserOrders } from "@/server/account/orders";
import { applyForReseller, reviewResellerApplication } from "@/server/reseller/service";
import { updateBatch07Settings } from "@/server/settings";
import {
  getWalletBalance,
  postWalletEntry,
  requestWalletAdjustment,
  reviewWalletAdjustment,
  SelfApprovalError,
} from "@/server/wallet/ledger";
import {
  refundOrderManual,
  refundOrderToBalance,
  RefundNotEligibleError,
  RefundThresholdError,
} from "@/server/wallet/refund";
import { createWalletTopup } from "@/server/wallet/topup";

const TEST_PIN = "482915";

let seq = 0;
const uid = () => `b7${Date.now().toString(36)}${(seq++).toString(36)}`;
const tag = uid();

let owner: Actor;
let owner2: Actor;
let ops: Actor;
let cs: Actor;
let finance: Actor;

let catId = "";
let schemaId = "";
let gameId = "";
let gameSlug = "";
let sku30kCode = "";
let sku150kCode = "";
let spId = "";
let qrisCode = "";
let balanceCode = "BALANCE";
const createdUserIds: string[] = [];
const createdOrderIds: string[] = [];

async function orderIdOf(invoice: string): Promise<string> {
  const row = await db.order.findUniqueOrThrow({ where: { invoice }, select: { id: true } });
  return row.id;
}

async function makeUser(opts: {
  tier?: Tier;
  verified?: boolean;
  balance?: bigint;
  points?: number;
}) {
  const id = `u-${uid()}`;
  const email = `${id}@example.test`;
  await db.user.create({
    data: {
      id,
      name: `User ${id}`,
      email,
      emailVerified: opts.verified ?? true,
      phone: "6281234567890",
      tier: opts.tier ?? "COMMON",
      pointBalance: 0,
    },
  });
  createdUserIds.push(id);

  if (opts.balance && opts.balance > 0n) {
    await db.$transaction(async (tx) => {
      await postWalletEntry(tx, {
        userId: id,
        type: "TOPUP",
        amount: opts.balance!,
        refType: "TEST_SEED",
        refId: `seed-${id}`,
        note: "Saldo awal uji",
      });
    });
  }
  if (opts.points && opts.points > 0) {
    await db.$transaction(async (tx) => {
      await postPointEntry(tx, {
        userId: id,
        type: "EARN",
        points: opts.points!,
        refType: "TEST_SEED",
        refId: `seed-pts-${id}`,
        note: "Poin awal uji",
        expiresAt: new Date(Date.now() + 90 * 86_400_000),
      });
    });
  }
  return { id, email };
}

beforeAll(async () => {
  const ownerId = `cms-own-${tag}`;
  const owner2Id = `cms-own2-${tag}`;
  const opsId = `cms-ops-${tag}`;
  const csId = `cms-cs-${tag}`;
  const finId = `cms-fin-${tag}`;

  await db.cmsUser.createMany({
    data: [
      {
        id: ownerId,
        email: `${ownerId}@example.test`,
        name: "Owner B7",
        role: "OWNER",
        active: true,
      },
      {
        id: owner2Id,
        email: `${owner2Id}@example.test`,
        name: "Owner2 B7",
        role: "OWNER",
        active: true,
      },
      { id: opsId, email: `${opsId}@example.test`, name: "Ops B7", role: "OPS", active: true },
      { id: csId, email: `${csId}@example.test`, name: "CS B7", role: "CS", active: true },
      {
        id: finId,
        email: `${finId}@example.test`,
        name: "Finance B7",
        role: "FINANCE",
        active: true,
      },
    ],
  });

  owner = { id: ownerId, name: "Owner B7", role: "OWNER" };
  owner2 = { id: owner2Id, name: "Owner2 B7", role: "OWNER" };
  ops = { id: opsId, name: "Ops B7", role: "OPS" };
  cs = { id: csId, name: "CS B7", role: "CS" };
  finance = { id: finId, name: "Finance B7", role: "FINANCE" };

  // Pastikan setting Batch 07 dalam kondisi standar untuk suite.
  await updateBatch07Settings(owner, {
    resellerMode: "FEE",
    resellerActivationFee: 50_000n,
    autoRefundFailed: true,
    csRefundThreshold: 100_000n,
    pointsEarnEnabled: true,
    pointsRedeemMaxBp: 5000,
  });

  const catRes = await saveCategory(owner, null, {
    slug: `cat-${tag}`,
    nameId: "Kategori B7",
    nameEn: "Category B7",
    pointRateBp: 200, // 2%
    sortOrder: 99,
    active: true,
  });
  if (!catRes.ok) throw new Error("gagal buat kategori");
  catId = catRes.id;

  const schRes = await saveAccountSchema(owner, null, {
    name: `Skema B7 ${tag}`,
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
  if (!schRes.ok) throw new Error("gagal buat skema");
  schemaId = schRes.id;

  gameSlug = `game-${tag}`;
  const gameRes = await saveGame(owner, null, {
    slug: gameSlug,
    nameId: "Game Uji B7",
    nameEn: "Test Game B7",
    publisher: "TestPub",
    categoryId: catId,
    accountSchemaId: schemaId,
    deliveryType: "AUTO",
    supportsIdCheck: true,
    region: "ID",
    initials: "B7",
    termsId: "Syarat",
    termsEn: "Terms",
    howToId: "Cara",
    howToEn: "How",
    status: "ACTIVE",
    isHot: false,
    sortOrder: 1,
  });
  if (!gameRes.ok) throw new Error("gagal buat game");
  gameId = gameRes.id;

  const spCode = `SP-${tag.toUpperCase()}`;
  const spRes = await saveCmsSupplier(owner, null, {
    code: spCode,
    name: "Sandbox B7",
    adapter: "SANDBOX_FAKE",
    apiBaseUrl: "",
    secretRef: "SANDBOX_SECRET",
    balance: "10000000",
    lowBalanceThreshold: "100000",
    active: "on",
  });
  if (!spRes.ok) throw new Error(`gagal buat supplier: ${JSON.stringify(spRes.errors)}`);
  spId = spRes.id;

  sku30kCode = `SKU30-${tag.toUpperCase()}`;
  setSandboxSupplierProducts(spCode, [
    { supplierCode: `${sku30kCode}-SP`, costPrice: 20_000n, active: true },
    { supplierCode: `SKU150-${tag.toUpperCase()}-SP`, costPrice: 120_000n, active: true },
  ]);

  const skuRes1 = await saveSku(owner, null, {
    code: sku30kCode,
    gameId,
    groupId: null,
    nameId: "Paket 30K",
    nameEn: "Pack 30K",
    baseQty: "100",
    bonusQty: "0",
    pricingMode: "MANUAL",
    roundTo: "100",
    deliveryType: "AUTO",
    bestSeller: false,
    active: "on",
    sortOrder: 1,
    supplierId: spId,
    supplierCode: `${sku30kCode}-SP`,
    costPrice: "20000",
    tiers: [
      { tier: "COMMON", price: "28000", markupBp: 0, markupFlat: "0" },
      { tier: "RESELLER", price: "25000", markupBp: 0, markupFlat: "0" },
    ],
  });
  if (!skuRes1.ok) throw new Error(`gagal buat sku 30k: ${JSON.stringify(skuRes1.errors)}`);

  sku150kCode = `SKU150-${tag.toUpperCase()}`;
  const skuRes2 = await saveSku(owner, null, {
    code: sku150kCode,
    gameId,
    groupId: null,
    nameId: "Paket 150K",
    nameEn: "Pack 150K",
    baseQty: "500",
    bonusQty: "0",
    pricingMode: "MANUAL",
    roundTo: "100",
    deliveryType: "AUTO",
    bestSeller: false,
    active: "on",
    sortOrder: 2,
    supplierId: spId,
    supplierCode: `${sku150kCode}-SP`,
    costPrice: "120000",
    tiers: [
      { tier: "COMMON", price: "150000", markupBp: 0, markupFlat: "0" },
      { tier: "RESELLER", price: "140000", markupBp: 0, markupFlat: "0" },
    ],
  });
  if (!skuRes2.ok) throw new Error(`gagal buat sku 150k: ${JSON.stringify(skuRes2.errors)}`);

  qrisCode = `QR-${tag.toUpperCase()}`;
  const pmRes = await saveCmsPaymentMethod(owner, null, {
    code: qrisCode,
    group: "QRIS",
    gateway: "SANDBOX_FAKE",
    nameId: "QRIS B7",
    nameEn: "QRIS B7",
    feeFlat: "0",
    feeBp: "0",
    feePaidBy: "BUYER",
    minAmount: "1000",
    maxAmount: "5000000",
    expiryMinutes: "60",
    active: "on",
    sortOrder: "1",
  });
  if (!pmRes.ok) throw new Error(`gagal buat payment method: ${JSON.stringify(pmRes.errors)}`);

  // Pastikan metode BALANCE ada.
  await db.paymentMethod.upsert({
    where: { code: "BALANCE" },
    create: {
      code: "BALANCE",
      group: "BALANCE",
      gateway: "INTERNAL_WALLET",
      nameId: "Saldo Maple",
      nameEn: "Maple Balance",
      feeFlat: 0n,
      feeBp: 0,
      feePaidBy: "STORE",
      minAmount: 1_000n,
      maxAmount: 0n,
      expiryMinutes: 60,
      active: true,
      sortOrder: -10,
    },
    update: { active: true },
  });
  balanceCode = "BALANCE";
});

afterAll(async () => {
  await updateBatch07Settings(owner, {
    resellerMode: "FEE",
    resellerActivationFee: 100_000n,
    autoRefundFailed: true,
    csRefundThreshold: 100_000n,
  }).catch(() => {});

  if (createdOrderIds.length > 0) {
    await db.order.updateMany({
      where: { id: { in: createdOrderIds } },
      data: { userId: null },
    });
    await db.order.deleteMany({ where: { id: { in: createdOrderIds } } }).catch(() => {});
  }
  await db.game.deleteMany({ where: { id: gameId } }).catch(() => {});
  await db.category.deleteMany({ where: { id: catId } }).catch(() => {});
  await db.accountSchema.deleteMany({ where: { id: schemaId } }).catch(() => {});
  await db.paymentMethod.deleteMany({ where: { code: qrisCode } }).catch(() => {});
  await db.supplier.deleteMany({ where: { id: spId } }).catch(() => {});

  for (const userId of createdUserIds) {
    await db.user
      .update({ where: { id: userId }, data: { email: `deleted-${userId}@deleted.test` } })
      .catch(() => {});
  }
});

describe("Batch 07 — Dompet, Poin, Tier, & Reseller", () => {
  it("konkurensi saldo: 10 checkout paralel dari saldo Rp 50.000 (harga Common Rp 28.000) → tepat 1 sukses, 9 gagal", async () => {
    const user = await makeUser({ tier: "COMMON", balance: 50_000n });

    // 10 permintaan paralel dengan kunci idempotensi berbeda pada SKU Rp 28.000 (member)
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        createOrder({
          // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
          pin: TEST_PIN,
          pinConfirm: TEST_PIN,
          gameSlug,
          skuCode: sku30kCode,
          methodCode: balanceCode,
          account: { userId: "123456" },
          whatsapp: "6281234567890",
          locale: "id",
          idempotencyKey: `conc-${tag}-${idx}-${randomUUID()}`,
          ip: "10.7.0.1",
          userId: user.id,
        }),
      ),
    );

    const successes = results.filter((r) => r.ok);
    const insuffs = results.filter((r) => !r.ok && r.code === "INSUFFICIENT_BALANCE");
    for (const s of successes) createdOrderIds.push(await orderIdOf(s.invoice));

    expect(successes).toHaveLength(1);
    expect(insuffs).toHaveLength(9);

    const balAfter = await getWalletBalance(user.id);
    expect(balAfter).toBe(22_000n); // 50.000 - 28.000 = 22.000

    const acct = await db.walletAccount.findUnique({ where: { userId: user.id } });
    expect(acct?.version).toBe(2); // seed +1, checkout +1
  });

  it("melindungi WalletEntry dan PointEntry dengan trigger append-only (tolak UPDATE/DELETE)", async () => {
    const user = await makeUser({ balance: 15_000n, points: 100 });
    await expect(
      db.$executeRawUnsafe(
        `UPDATE rd_test."WalletEntry" SET "amount" = 999999 WHERE "userId" = '${user.id}'`,
      ),
    ).rejects.toThrow(/append-only/);
    await expect(
      db.$executeRawUnsafe(`DELETE FROM rd_test."PointEntry" WHERE "userId" = '${user.id}'`),
    ).rejects.toThrow(/append-only/);
  });

  it("topup saldo via gateway SANDBOX_FAKE & webhook bertanda tangan idempoten", async () => {
    const user = await makeUser({ verified: true, balance: 0n });
    const topup = await createWalletTopup({
      userId: user.id,
      methodCode: qrisCode,
      amount: 45_000n,
    });
    expect(topup.ok).toBe(true);
    if (!topup.ok) return;

    const row = await db.walletTopup.findUniqueOrThrow({ where: { id: topup.id } });
    const payload = Buffer.from(
      JSON.stringify({
        eventId: `ev-topup-${uid()}`,
        gatewayRef: row.gatewayRef,
        status: "PAID",
        paidAmount: row.total.toString(),
        paidAt: new Date().toISOString(),
      }),
    );
    const headers = new Headers({ "x-sandbox-signature": signSandboxWebhook(payload) });
    const wh1 = await processPaymentWebhook("SANDBOX_FAKE", payload, headers);
    expect(wh1.ok).toBe(true);
    expect(await getWalletBalance(user.id)).toBe(45_000n);

    // Duplikasi webhook (eventId baru, gatewayRef sama) tidak menggandakan saldo
    const payload2 = Buffer.from(
      JSON.stringify({
        eventId: `ev-topup-dup-${uid()}`,
        gatewayRef: row.gatewayRef,
        status: "PAID",
        paidAmount: row.total.toString(),
        paidAt: new Date().toISOString(),
      }),
    );
    const headers2 = new Headers({ "x-sandbox-signature": signSandboxWebhook(payload2) });
    await processPaymentWebhook("SANDBOX_FAKE", payload2, headers2);
    expect(await getWalletBalance(user.id)).toBe(45_000n);
  });

  it("pesanan yang memakai poin tidak mendapat poin; pesanan biasa tetap mendapat (D-073)", async () => {
    const user = await makeUser({ balance: 100_000n, points: 1_000 });
    const buyWith = async (pointsUsed: number) => {
      const res = await createOrder({
        pin: TEST_PIN,
        pinConfirm: TEST_PIN,
        gameSlug,
        skuCode: sku30kCode,
        methodCode: balanceCode,
        account: { userId: "123456" },
        whatsapp: "6281234567890",
        locale: "id",
        idempotencyKey: `noearn-${randomUUID()}`,
        ip: "10.7.0.9",
        userId: user.id,
        pointsUsed,
      });
      if (!res.ok) throw new Error(`gagal buat order: ${res.code}`);
      const id = await orderIdOf(res.invoice);
      createdOrderIds.push(id);
      await fulfillOrder(id);
      return db.order.findUniqueOrThrow({ where: { id } });
    };

    const redeemed = await buyWith(1_000);
    expect(redeemed).toMatchObject({ status: "SUCCESS", pointsUsed: 1_000, pointsEarned: 0 });
    expect(await getAvailablePoints(user.id)).toBe(0);

    const normal = await buyWith(0);
    expect(normal).toMatchObject({ status: "SUCCESS", pointsUsed: 0, pointsEarned: 560 });
    expect(await getAvailablePoints(user.id)).toBe(560);
  });

  it("auto-refund FAILED ke saldo untuk user login, tidak untuk tamu, dan refund manual unik per order", async () => {
    const user = await makeUser({ tier: "COMMON", balance: 40_000n });
    const ordRes = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode: sku30kCode,
      methodCode: balanceCode,
      account: { userId: "999003" }, // sandbox INVALID_TARGET -> langsung FAILED permanen
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `autofail-${tag}-${randomUUID()}`,
      ip: "10.7.0.2",
      userId: user.id,
    });
    expect(ordRes.ok).toBe(true);
    if (!ordRes.ok) return;
    const ordId = await orderIdOf(ordRes.invoice);
    createdOrderIds.push(ordId);

    // Balance berkurang dulu 28.000 -> 12.000
    expect(await getWalletBalance(user.id)).toBe(12_000n);

    await fulfillOrder(ordId);
    const afterOrd = await db.order.findUniqueOrThrow({ where: { id: ordId } });
    expect(afterOrd.status).toBe("REFUNDED");
    expect(await getWalletBalance(user.id)).toBe(40_000n); // otomatis dikembalikan!

    // Refund ulang ditolak dengan ALREADY_REFUNDED
    await expect(refundOrderToBalance(owner, ordId, "coba dobel")).rejects.toThrow(
      RefundNotEligibleError,
    );

    // Order tamu gagal tidak pernah auto-refund ke saldo
    const guestOrd = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode: sku30kCode,
      methodCode: qrisCode,
      account: { userId: "999003" },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `guestfail-${tag}-${randomUUID()}`,
      ip: "10.7.0.3",
    });
    expect(guestOrd.ok).toBe(true);
    if (!guestOrd.ok) return;
    const guestOrdId = await orderIdOf(guestOrd.invoice);
    createdOrderIds.push(guestOrdId);

    const guestPay = await db.payment.findFirstOrThrow({ where: { orderId: guestOrdId } });
    const gPayload = Buffer.from(
      JSON.stringify({
        eventId: `ev-g-${uid()}`,
        gatewayRef: guestPay.gatewayRef,
        status: "PAID",
        paidAmount: guestPay.amount.toString(),
        paidAt: new Date().toISOString(),
      }),
    );
    await processPaymentWebhook(
      "SANDBOX_FAKE",
      gPayload,
      new Headers({ "x-sandbox-signature": signSandboxWebhook(gPayload) }),
    );
    await fulfillOrder(guestOrdId);
    const guestAfter = await db.order.findUniqueOrThrow({ where: { id: guestOrdId } });
    expect(guestAfter.status).toBe("FAILED");
    await expect(refundOrderToBalance(owner, guestOrdId, "tamu")).rejects.toThrow(
      RefundNotEligibleError,
    );
    // OPS ditolak refund manual, FINANCE diizinkan
    await expect(refundOrderManual(ops, guestOrdId, { reason: "bank" })).rejects.toThrow(
      ForbiddenError,
    );
    await refundOrderManual(finance, guestOrdId, { reason: "Transfer BCA" });
    const guestManualRefunded = await db.order.findUniqueOrThrow({
      where: { id: guestOrdId },
    });
    expect(guestManualRefunded.status).toBe("REFUNDED");
  });

  it("RBAC ambang batas CS refund & penyesuaian saldo 2 langkah (request vs approve)", async () => {
    const user = await makeUser({ tier: "COMMON", balance: 0n });

    // Buat order FAILED Rp 150.000 (melebihi batas CS 100.000) dengan autoRefund dimatikan sementara
    await updateBatch07Settings(owner, { autoRefundFailed: false });
    const bigOrd = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode: sku150kCode,
      methodCode: qrisCode,
      account: { userId: "999003" },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `bigord-${tag}-${randomUUID()}`,
      ip: "10.7.0.4",
      userId: user.id,
    });
    expect(bigOrd.ok).toBe(true);
    if (bigOrd.ok) {
      const bigOrdId = await orderIdOf(bigOrd.invoice);
      createdOrderIds.push(bigOrdId);
      const p = await db.payment.findFirstOrThrow({ where: { orderId: bigOrdId } });
      const buf = Buffer.from(
        JSON.stringify({
          eventId: `ev-big-${uid()}`,
          gatewayRef: p.gatewayRef,
          status: "PAID",
          paidAmount: p.amount.toString(),
          paidAt: new Date().toISOString(),
        }),
      );
      await processPaymentWebhook(
        "SANDBOX_FAKE",
        buf,
        new Headers({ "x-sandbox-signature": signSandboxWebhook(buf) }),
      );
      await fulfillOrder(bigOrdId);

      // CS melebihi threshold 100k -> RefundThresholdError
      await expect(refundOrderToBalance(cs, bigOrdId, "melebihi batas")).rejects.toThrow(
        RefundThresholdError,
      );
      // OWNER melewati batas CS dengan mulus
      await refundOrderToBalance(owner, bigOrdId, "Disetujui Owner");
      expect(await getWalletBalance(user.id)).toBe(150_000n);
    }
    await updateBatch07Settings(owner, { autoRefundFailed: true });

    // Penyesuaian saldo: CS ditolak mengajukan
    await expect(
      requestWalletAdjustment(cs, { userId: user.id, amount: 10_000n, reason: "bonus" }),
    ).rejects.toThrow(ForbiddenError);

    // OPS mengajukan, OPS ditolak menyetujui, OWNER2 menyetujui, OWNER gagal menyetujui miliknya sendiri saat ada OWNER lain
    const reqByOps = await requestWalletAdjustment(ops, {
      userId: user.id,
      amount: -20_000n,
      reason: "Koreksi selisih",
    });
    await expect(
      reviewWalletAdjustment(ops, reqByOps.id, { decision: "APPROVED" }),
    ).rejects.toThrow(ForbiddenError);
    await reviewWalletAdjustment(owner, reqByOps.id, { decision: "APPROVED", reviewNote: "OK" });
    expect(await getWalletBalance(user.id)).toBe(130_000n);

    const reqByOwner = await requestWalletAdjustment(owner, {
      userId: user.id,
      amount: 5_000n,
      reason: "Kompensasi",
    });
    await expect(
      reviewWalletAdjustment(owner, reqByOwner.id, { decision: "APPROVED" }),
    ).rejects.toThrow(SelfApprovalError);
    await reviewWalletAdjustment(owner2, reqByOwner.id, {
      decision: "REJECTED",
      reviewNote: "Batal",
    });
    expect(await getWalletBalance(user.id)).toBe(130_000n);
  });

  it("siklus poin: earn saat SUCCESS, tolak >50% subtotal, release saat expired, dan kedaluwarsa FIFO", async () => {
    const user = await makeUser({ tier: "COMMON", balance: 100_000n, points: 20_000 });

    // Tukar melebihi 50% subtotal (28.000 * 50% = 14.000) -> ditolak POINTS_EXCEED_LIMIT
    const overRes = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode: sku30kCode,
      methodCode: balanceCode,
      account: { userId: "123456" },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `ptsover-${tag}-${randomUUID()}`,
      ip: "10.7.0.5",
      userId: user.id,
      pointsUsed: 15_000,
    });
    expect(overRes.ok).toBe(false);
    if (!overRes.ok) expect(overRes.code).toBe("POINTS_EXCEEDS_LIMIT");

    // Buat order QRIS dengan 10.000 poin lalu kedaluwarsakan -> poin harus kembali
    const expOrd = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode: sku30kCode,
      methodCode: qrisCode,
      account: { userId: "123456" },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `ptsexp-${tag}-${randomUUID()}`,
      ip: "10.7.0.6",
      userId: user.id,
      pointsUsed: 10_000,
    });
    expect(expOrd.ok).toBe(true);
    if (expOrd.ok) {
      const expOrdId = await orderIdOf(expOrd.invoice);
      createdOrderIds.push(expOrdId);
      expect(await getAvailablePoints(user.id)).toBe(10_000);
      await db.order.update({
        where: { id: expOrdId },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });
      await expireDueOrders();
      expect(await getAvailablePoints(user.id)).toBe(20_000);
    }

    // Order BALANCE sukses yang memakai poin: tidak mendapat poin baru (D-073)
    const okOrd = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode: sku30kCode,
      methodCode: balanceCode,
      account: { userId: "123456" },
      whatsapp: "6281234567890",
      locale: "id",
      idempotencyKey: `ptsok-${tag}-${randomUUID()}`,
      ip: "10.7.0.7",
      userId: user.id,
      pointsUsed: 10_000,
    });
    expect(okOrd.ok).toBe(true);
    if (okOrd.ok) {
      const okOrdId = await orderIdOf(okOrd.invoice);
      createdOrderIds.push(okOrdId);
      await fulfillOrder(okOrdId);
      const doneOrd = await db.order.findUniqueOrThrow({ where: { id: okOrdId } });
      expect(doneOrd.status).toBe("SUCCESS");
      expect(doneOrd.pointsEarned).toBe(0); // memakai poin → tidak mendapat poin (D-073)
      expect(await getAvailablePoints(user.id)).toBe(10_000);
    }

    // Uji kedaluwarsa FIFO pada user bersih: batch lama 500 (sudah lewat), batch baru 300 (masih aktif), redeem 200 -> sisa 600 (300 lama kadaluarsa, 300 baru tetap utuh!)
    const fifoUser = await makeUser({ points: 0 });
    const tOld = new Date("2025-01-01T00:00:00Z");
    const tMid = new Date("2025-02-01T00:00:00Z");
    const tNew = new Date("2025-03-01T00:00:00Z");
    const pastExpiry = new Date(Date.now() - 86_400_000);
    const futureExpiry = new Date(Date.now() + 90 * 86_400_000);

    await db.$transaction(async (tx) => {
      await postPointEntry(tx, {
        userId: fifoUser.id,
        type: "EARN",
        points: 500,
        refType: "FIFO",
        refId: `b1-${uid()}`,
        expiresAt: pastExpiry,
        now: tOld,
      });
      await postPointEntry(tx, {
        userId: fifoUser.id,
        type: "EARN",
        points: 300,
        refType: "FIFO",
        refId: `b2-${uid()}`,
        expiresAt: futureExpiry,
        now: tMid,
      });
      await postPointEntry(tx, {
        userId: fifoUser.id,
        type: "REDEEM",
        points: -200,
        refType: "FIFO",
        refId: `r1-${uid()}`,
        now: tNew,
      });
    });

    const expRes = await expireDuePoints(new Date());
    expect(expRes.pointsExpired).toBeGreaterThanOrEqual(300);
    expect(await getAvailablePoints(fifoUser.id)).toBe(300); // tepat batch baru yang tersisa
  });

  it("level harga Common vs Reseller & pengajuan Reseller mode FEE (saldo) dan MANUAL (review CMS)", async () => {
    const uFee = await makeUser({ tier: "COMMON", balance: 60_000n });
    const before = await getProduct(gameSlug, "COMMON");
    expect(before?.groups[0]?.items[0]?.price).toBe(28_000n);

    // Upgrade FEE via saldo 50.000
    await updateBatch07Settings(owner, { resellerMode: "FEE", resellerActivationFee: 50_000n });
    const upg = await applyForReseller({ userId: uFee.id, methodCode: "BALANCE" });
    expect(upg.ok).toBe(true);
    if (upg.ok) expect(upg.upgraded).toBe(true);

    const dbFeeUser = await db.user.findUniqueOrThrow({ where: { id: uFee.id } });
    expect(dbFeeUser.tier).toBe("RESELLER");
    expect(await getWalletBalance(uFee.id)).toBe(10_000n);

    const rslProd = await getProduct(gameSlug, dbFeeUser.tier);
    expect(rslProd?.groups[0]?.items[0]?.price).toBe(25_000n);

    // Mode MANUAL
    await updateBatch07Settings(owner, { resellerMode: "MANUAL" });
    const uMan = await makeUser({ tier: "COMMON" });
    const manRes = await applyForReseller({ userId: uMan.id, note: "Toko warnet" });
    expect(manRes.ok).toBe(true);
    if (!manRes.ok) return;
    expect(manRes.status).toBe("PENDING");
    expect(manRes.upgraded).toBe(false);

    // Setujui di CMS -> level langsung Reseller
    await reviewResellerApplication(owner, manRes.id, {
      decision: "APPROVED",
      reviewNote: "Terverifikasi",
    });
    const dbManUser = await db.user.findUniqueOrThrow({ where: { id: uMan.id } });
    expect(dbManUser.tier).toBe("RESELLER");
  });
});

describe("Pengajuan refund (D-068)", () => {
  async function paidOrder(opts: {
    status: "SUCCESS" | "FAILED" | "MANUAL_QUEUE" | "PROCESSING" | "EXPIRED";
    userId?: string;
    total?: bigint;
    pointsEarned?: number;
    completedAt?: Date;
  }) {
    const key = randomUUID();
    const token = deriveOrderToken(key);
    const total = opts.total ?? 28_000n;
    const sku = await db.sku.findUniqueOrThrow({ where: { code: sku30kCode } });
    const paid = opts.status !== "EXPIRED";
    const row = await db.order.create({
      data: {
        invoice: `INV-${uid().toUpperCase()}`,
        publicTokenHash: hashOrderToken(token),
        idempotencyKey: key,
        userId: opts.userId ?? null,
        phone: "6281234567890",
        status: opts.status,
        subtotal: total,
        fee: 0n,
        total,
        pointsEarned: opts.pointsEarned ?? 0,
        expiresAt: new Date(Date.now() + 3600_000),
        paidAt: paid ? new Date(Date.now() - 60_000) : null,
        completedAt: opts.status === "SUCCESS" ? (opts.completedAt ?? new Date()) : null,
        lines: {
          create: {
            skuId: sku.id,
            gameId,
            unitPrice: total,
            accountData: { userId: "123456" },
            skuNameId: "Paket 30K",
            gameNameId: "Game Uji B7",
            ...(opts.status === "MANUAL_QUEUE" && {
              manualTask: { create: { slaDueAt: new Date(Date.now() + 86_400_000) } },
            }),
          },
        },
        ...(paid && {
          payments: {
            create: {
              methodId: (await db.paymentMethod.findUniqueOrThrow({ where: { code: qrisCode } }))
                .id,
              methodCode: qrisCode,
              methodGroup: "QRIS",
              gateway: "SANDBOX_FAKE",
              amount: total,
              paidAmount: total,
              status: "PAID",
              paidAt: new Date(Date.now() - 60_000),
              expiresAt: new Date(Date.now() + 3600_000),
            },
          },
        }),
      },
    });
    createdOrderIds.push(row.id);
    return { ...row, token };
  }
  const payout = {
    payoutChannel: "BCA",
    payoutName: "Pembeli Uji",
    payoutNumber: "123 456 7890",
    phone: "081234567890",
  };
  const statusOf = async (id: string) =>
    (await db.order.findUniqueOrThrow({ where: { id }, select: { status: true } })).status;

  it("akun: ajukan → tinjau → setujui (dua admin serentak) = saldo kembali tepat sekali, poin ditarik", async () => {
    const user = await makeUser({ points: 30 });
    const order = await paidOrder({ status: "SUCCESS", userId: user.id, pointsEarned: 50 });
    const req = await submitRefundRequest({
      invoice: order.invoice,
      token: order.token,
      reason: "NOT_RECEIVED",
      note: "Belum masuk",
    });
    await expect(
      submitRefundRequest({
        invoice: order.invoice,
        token: order.token,
        reason: "PARTIAL",
        note: "",
      }),
    ).rejects.toMatchObject({ code: "ALREADY_REQUESTED" });

    // Akun: terhitung di Selesai dan di Refund; total refund masih nol, 1 menunggu.
    const counts = await countUserOrders(user.id);
    expect(counts).toMatchObject({ all: 1, success: 1, refunded: 1 });
    expect(await getAccountTotals(user.id)).toMatchObject({ refunded: 0n, refundsOpen: 1 });

    await startRefundReview(cs, req.id);
    const results = await Promise.allSettled([
      approveRefundRequest(owner, req.id),
      approveRefundRequest(owner2, req.id),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);

    expect(await getWalletBalance(user.id)).toBe(28_000n);
    expect(await statusOf(order.id)).toBe("REFUNDED");
    // Poin hadiah 50 ditarik, tapi saldo poin (30) tidak boleh minus.
    expect(await getAvailablePoints(user.id)).toBe(0);
    expect(await getAccountTotals(user.id)).toMatchObject({ refunded: 28_000n, refundsOpen: 0 });
    const view = await getPublicOrderByInvoiceAndToken(order.invoice, order.token);
    expect(view?.refund).toMatchObject({ status: "REFUNDED", destination: "BALANCE" });
    expect(view?.canRequestRefund).toBe(false);
    expect(await db.adminAlert.count({ where: { entityId: req.id, resolvedAt: null } })).toBe(0);
    const jobs = await db.outboxJob.findMany({
      where: { idempotencyKey: { contains: `refund:${req.id}:` } },
    });
    expect(jobs.length).toBeGreaterThanOrEqual(3); // diajukan, ditinjau, dana kembali
  });

  it("tamu: wajib nomor WA pesanan; disetujui → tidak bisa dikirim ulang → Finance unggah bukti", async () => {
    const order = await paidOrder({ status: "MANUAL_QUEUE" });
    const base = { invoice: order.invoice, token: order.token, reason: "TOO_LONG", note: "" };
    await expect(submitRefundRequest(base)).rejects.toMatchObject({ code: "PHONE_MISMATCH" });
    await expect(
      submitRefundRequest({ ...base, ...payout, phone: "081299999999" }),
    ).rejects.toMatchObject({ code: "PHONE_MISMATCH" });
    await expect(
      submitRefundRequest({ ...base, ...payout, payoutNumber: "BCA-12" }),
    ).rejects.toMatchObject({ code: "PAYOUT_NUMBER" });
    const req = await submitRefundRequest({ ...base, ...payout });

    // Nomor rekening terenkripsi di DB; CS melihat tersamar, Finance lengkap.
    const raw = await db.refundRequest.findUniqueOrThrow({ where: { id: req.id } });
    expect(raw.payoutNumber).toMatch(/^enc:v1:/);
    expect((await getCmsRefund(cs, req.id))?.payoutNumber).toBe("••••7890");
    expect((await getCmsRefund(finance, req.id))?.payoutNumber).toBe("1234567890");

    await expect(payRefundRequest(finance, req.id, "proofs/a.png")).rejects.toMatchObject({
      code: "STALE",
    });
    expect(await approveRefundRequest(ops, req.id)).toEqual({ status: "APPROVED" });
    expect(await statusOf(order.id)).toBe("MANUAL_QUEUE");
    const task = await db.manualTask.findFirstOrThrow({
      where: { orderLine: { orderId: order.id } },
    });
    expect(task.status).toBe("FAILED");
    await expect(retryCmsOrderFulfillment(ops, order.id)).rejects.toBeInstanceOf(
      RefundApprovedError,
    );

    await expect(payRefundRequest(ops, req.id, "proofs/a.png")).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(payRefundRequest(finance, req.id, " ")).rejects.toMatchObject({
      code: "PROOF_REQUIRED",
    });
    await payRefundRequest(finance, req.id, "proofs/a.png");
    expect(await statusOf(order.id)).toBe("REFUNDED");
    const view = await getPublicOrderByInvoiceAndToken(order.invoice, order.token);
    expect(view?.refund).toMatchObject({ status: "REFUNDED", payout: "BCA ••••7890" });
    expect(view?.refund?.proofUrl).toContain("proofs/a.png");
  });

  it("tolak wajib alasan & bisa dibuka lagi; batas CS dan pesanan yang sedang dikirim dijaga", async () => {
    const user = await makeUser({});
    const order = await paidOrder({ status: "FAILED", userId: user.id, total: 150_000n });
    const send = { invoice: order.invoice, token: order.token };
    await expect(
      submitRefundRequest({ ...send, reason: "OTHER", note: " " }),
    ).rejects.toMatchObject({ code: "NOTE_REQUIRED" });
    await expect(
      submitRefundRequest({ ...send, reason: "TOO_LONG", note: "" }),
    ).rejects.toMatchObject({ code: "INVALID_REASON" });
    await expect(
      submitRefundRequest({ ...send, token: "salah", reason: "NOT_RECEIVED", note: "" }),
    ).rejects.toMatchObject({ code: "ORDER_NOT_FOUND" });
    const req = await submitRefundRequest({ ...send, reason: "NOT_RECEIVED", note: "" });

    await expect(approveRefundRequest(cs, req.id)).rejects.toBeInstanceOf(RefundThresholdError);
    await expect(rejectRefundRequest(cs, req.id, "")).rejects.toMatchObject({
      code: "NOTE_REQUIRED",
    });
    await rejectRefundRequest(cs, req.id, "Bukti kurang jelas");
    await expect(approveRefundRequest(owner, req.id)).rejects.toMatchObject({ code: "STALE" });
    await startRefundReview(cs, req.id);

    await db.order.update({ where: { id: order.id }, data: { status: "PROCESSING" } });
    await expect(approveRefundRequest(owner, req.id)).rejects.toMatchObject({
      code: "ORDER_BUSY",
    });
    expect((await db.refundRequest.findUniqueOrThrow({ where: { id: req.id } })).status).toBe(
      "REVIEWING",
    ); // seluruh transaksi batal
    expect(await getWalletBalance(user.id)).toBe(0n);
    await db.order.update({ where: { id: order.id }, data: { status: "FAILED" } });

    // Refund langsung dari halaman pesanan ikut menutup pengajuan yang terbuka.
    await refundOrderToBalance(owner, order.id, "Langsung");
    const closed = await db.refundRequest.findUniqueOrThrow({ where: { id: req.id } });
    expect(closed).toMatchObject({ status: "REFUNDED", paidById: owner.id });
    await expect(approveRefundRequest(owner2, req.id)).rejects.toMatchObject({ code: "STALE" });
    expect(await getWalletBalance(user.id)).toBe(150_000n);
  });

  it("lewat 3 hari ditolak; pesanan kedaluwarsa berlabel sendiri & belum dibayar; ringkasan Owner", async () => {
    const user = await makeUser({});
    const old = await paidOrder({
      status: "SUCCESS",
      userId: user.id,
      completedAt: new Date(Date.now() - 4 * 86_400_000),
    });
    await expect(
      submitRefundRequest({
        invoice: old.invoice,
        token: old.token,
        reason: "NOT_RECEIVED",
        note: "",
      }),
    ).rejects.toMatchObject({ code: "NOT_ELIGIBLE" });

    const expired = await paidOrder({ status: "EXPIRED", userId: user.id });
    const rows = await listUserOrders(user.id, "id", { status: "failed" });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ invoice: expired.invoice, status: "expired", unpaid: true });

    const summary = await getRefundSummary(owner);
    expect(summary.balance).toBeGreaterThanOrEqual(178_000n);
    expect(summary.transfer).toBeGreaterThanOrEqual(28_000n);
    expect(summary.monthAmount).toBe(summary.balance + summary.transfer);
    expect(summary.reasons.length).toBeGreaterThan(0);
  });
});
