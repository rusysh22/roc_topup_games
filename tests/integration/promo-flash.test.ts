import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Actor } from "@/server/audit";
import { saveAccountSchema } from "@/server/catalog/account-schemas";
import { saveCategory } from "@/server/catalog/categories";
import { saveGame } from "@/server/catalog/games";
import { searchStoreGames } from "@/server/catalog/search";
import { saveSku } from "@/server/catalog/skus";
import { addSearchAlias, saveCmsPage, saveFaq } from "@/server/cms/content";
import { saveCmsPaymentMethod } from "@/server/cms/payment-methods";
import { createFlashSale, savePromoCode } from "@/server/cms/promos";
import { saveCmsSupplier } from "@/server/cms/suppliers";
import { updateStoreContentConfig } from "@/server/content/service";
import type { Tier } from "@/server/catalog/pricing";
import { db } from "@/server/db";
import { setSandboxSupplierProducts } from "@/server/fulfillment/sandbox-fake";
import { createOrder } from "@/server/orders/create";
import { expireDueOrders } from "@/server/orders/jobs";
import { processPaymentWebhook } from "@/server/orders/webhook";
import { signSandboxWebhook } from "@/server/payments/sandbox-fake";
import { ForbiddenError } from "@/server/policy";
import { postPointEntry } from "@/server/points/ledger";
import { listHomePromos } from "@/server/promo/home-promos";
import { validateAndQuotePromo } from "@/server/promo/promo";
import { updateBatch07Settings } from "@/server/settings";
import { postWalletEntry } from "@/server/wallet/ledger";
import { refundOrderToBalance } from "@/server/wallet/refund";

const TEST_PIN = "482915";

let seq = 0;
const uid = () => `b8${Date.now().toString(36)}${(seq++).toString(36)}`;
const tag = uid();

let owner: Actor;
let ops: Actor;
let content: Actor;

let catId = "";
let schemaId = "";
let gameId = "";
let gameSlug = "";
let skuId = "";
let skuCode = "";
let spId = "";
let qrisCode = "";
const createdUserIds: string[] = [];
const createdOrderIds: string[] = [];
const createdPromoIds: string[] = [];
const createdFlashIds: string[] = [];
const createdPageIds: string[] = [];
const createdFaqIds: string[] = [];

async function makeUser(opts: { tier?: Tier; balance?: bigint; points?: number }) {
  const id = `u-${uid()}`;
  const email = `${id}@example.test`;
  await db.user.create({
    data: {
      id,
      name: `User ${id}`,
      email,
      emailVerified: true,
      phone: "6281234500001",
      tier: opts.tier ?? "COMMON",
      pointBalance: 0,
    },
  });
  createdUserIds.push(id);

  if (opts.balance && opts.balance > 0n) {
    await db.$transaction((tx) =>
      postWalletEntry(tx, {
        userId: id,
        type: "TOPUP",
        amount: opts.balance!,
        refType: "TEST_SEED",
        refId: `seed-${id}`,
        note: "Saldo awal B8",
      }),
    );
  }
  if (opts.points && opts.points > 0) {
    await db.$transaction((tx) =>
      postPointEntry(tx, {
        userId: id,
        type: "EARN",
        points: opts.points!,
        refType: "TEST_SEED",
        refId: `seed-pts-${id}`,
        note: "Poin awal B8",
        expiresAt: new Date(Date.now() + 90 * 86_400_000),
      }),
    );
  }
  return { id, email };
}

async function orderIdOf(invoice: string) {
  const row = await db.order.findUniqueOrThrow({ where: { invoice }, select: { id: true } });
  createdOrderIds.push(row.id);
  return row.id;
}

beforeAll(async () => {
  const ownerId = `cms-own-${tag}`;
  const opsId = `cms-ops-${tag}`;
  const contentId = `cms-cnt-${tag}`;
  await db.cmsUser.createMany({
    data: [
      {
        id: ownerId,
        email: `${ownerId}@example.test`,
        name: "Owner B8",
        role: "OWNER",
        active: true,
      },
      { id: opsId, email: `${opsId}@example.test`, name: "Ops B8", role: "OPS", active: true },
      {
        id: contentId,
        email: `${contentId}@example.test`,
        name: "Content B8",
        role: "CONTENT",
        active: true,
      },
    ],
  });
  owner = { id: ownerId, name: "Owner B8", role: "OWNER" };
  ops = { id: opsId, name: "Ops B8", role: "OPS" };
  content = { id: contentId, name: "Content B8", role: "CONTENT" };

  await updateBatch07Settings(owner, {
    resellerMode: "FEE",
    resellerActivationFee: 100_000n,
    autoRefundFailed: true,
    csRefundThreshold: 100_000n,
    pointsEarnEnabled: true,
    pointsRedeemMaxBp: 5000,
  });

  const catRes = await saveCategory(owner, null, {
    slug: `cat-${tag}`,
    nameId: `Kategori ${tag}`,
    nameEn: `Category ${tag}`,
    pointRateBp: 100,
    sortOrder: 99,
    active: true,
  });
  if (!catRes.ok) throw new Error("gagal cat");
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
  if (!schRes.ok) throw new Error("gagal skema");
  schemaId = schRes.id;

  gameSlug = `game-${tag}`;
  const gameRes = await saveGame(owner, null, {
    slug: gameSlug,
    nameId: `Stellar Frontier ${tag}`,
    nameEn: `Stellar Frontier ${tag}`,
    publisher: "FrontierPub",
    categoryId: catId,
    accountSchemaId: schemaId,
    deliveryType: "AUTO",
    supportsIdCheck: true,
    region: "ID",
    initials: "SF",
    termsId: "Syarat",
    termsEn: "Terms",
    howToId: "Cara",
    howToEn: "How",
    status: "ACTIVE",
    isHot: false,
    sortOrder: 1,
  });
  if (!gameRes.ok) throw new Error("gagal game");
  gameId = gameRes.id;

  const spCode = `SP-${tag.toUpperCase()}`;
  const spRes = await saveCmsSupplier(owner, null, {
    code: spCode,
    name: "Sandbox B8",
    adapter: "SANDBOX_FAKE",
    apiBaseUrl: "",
    secretRef: "SANDBOX_SECRET",
    balance: "10000000",
    lowBalanceThreshold: "100000",
    active: "on",
  });
  if (!spRes.ok) throw new Error("gagal supplier");
  spId = spRes.id;

  skuCode = `SKU30-${tag.toUpperCase()}`;
  setSandboxSupplierProducts(spCode, [
    { supplierCode: `${skuCode}-SP`, costPrice: 12_000n, active: true },
  ]);

  const skuRes = await saveSku(owner, null, {
    code: skuCode,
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
    supplierCode: `${skuCode}-SP`,
    costPrice: "12000",
    tiers: [
      { tier: "COMMON", price: "28000", markupBp: 0, markupFlat: "0" },
      { tier: "RESELLER", price: "25000", markupBp: 0, markupFlat: "0" },
    ],
  });
  if (!skuRes.ok) throw new Error("gagal sku");
  skuId = skuRes.id;

  qrisCode = `QR-${tag.toUpperCase()}`;
  const pmRes = await saveCmsPaymentMethod(owner, null, {
    code: qrisCode,
    group: "QRIS",
    gateway: "SANDBOX_FAKE",
    nameId: "QRIS B8",
    nameEn: "QRIS B8",
    feeFlat: "0",
    feeBp: "0",
    feePaidBy: "BUYER",
    minAmount: "1000",
    maxAmount: "5000000",
    expiryMinutes: "60",
    active: "on",
    sortOrder: "1",
  });
  if (!pmRes.ok) throw new Error("gagal pm");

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
});

afterAll(async () => {
  if (createdOrderIds.length > 0) {
    await db.order.updateMany({ where: { id: { in: createdOrderIds } }, data: { userId: null } });
    await db.order.deleteMany({ where: { id: { in: createdOrderIds } } }).catch(() => {});
  }
  await db.flashSale.deleteMany({ where: { id: { in: createdFlashIds } } }).catch(() => {});
  await db.promoCode.deleteMany({ where: { id: { in: createdPromoIds } } }).catch(() => {});
  await db.cmsPage.deleteMany({ where: { id: { in: createdPageIds } } }).catch(() => {});
  await db.faq.deleteMany({ where: { id: { in: createdFaqIds } } }).catch(() => {});
  await db.game.deleteMany({ where: { id: gameId } }).catch(() => {});
  await db.category.deleteMany({ where: { id: catId } }).catch(() => {});
  await db.accountSchema.deleteMany({ where: { id: schemaId } }).catch(() => {});
  await db.paymentMethod.deleteMany({ where: { code: qrisCode } }).catch(() => {});
  await db.supplier.deleteMany({ where: { id: spId } }).catch(() => {});
  for (const userId of createdUserIds) {
    await db.user
      .update({ where: { id: userId }, data: { email: `del-${userId}@deleted.test` } })
      .catch(() => {});
  }
});

describe("Batch 08 — Promo, Flash Sale, Search & Content", () => {
  it("kartu promo: gambar tersimpan & bisa dihapus, sisa stok ikut pilihan admin (D-065)", async () => {
    const code = `CARD_${tag.toUpperCase()}`;
    const input = {
      code,
      descriptionId: "Hemat Rp5.000",
      type: "FLAT",
      value: "5000",
      quotaTotal: 20,
      isPublic: true,
      showStock: true,
      active: true,
    };
    const card = async () => (await listHomePromos()).find((p) => p.code === code);

    const made = await savePromoCode(ops, null, input, { imageKey: "promos/contoh.webp" });
    if (!made.ok) throw new Error(JSON.stringify(made.errors));
    createdPromoIds.push(made.id);
    await db.promoCode.update({ where: { id: made.id }, data: { quotaUsed: 8 } });
    expect((await card())?.stock).toEqual({ left: 12, total: 20 });
    expect((await card())?.showCountdown).toBe(false);
    expect((await card())?.imageUrl).toContain("promos/contoh.webp");

    // Simpan tanpa gambar baru → gambar lama tetap; stok dimatikan → tidak dikirim ke toko.
    await savePromoCode(ops, made.id, { ...input, showStock: false, showCountdown: true });
    expect((await card())?.stock).toBeNull();
    expect((await card())?.showCountdown).toBe(true);
    expect((await card())?.imageUrl).toContain("promos/contoh.webp");

    await savePromoCode(ops, made.id, { ...input, isPublic: false }, { imageKey: null });
    expect((await db.promoCode.findUniqueOrThrow({ where: { id: made.id } })).imageKey).toBeNull();
  });

  it("konkurensi promo: 10 checkout paralel untuk kuota 3 -> tepat 3 sukses, 7 ditolak PROMO_QUOTA_EXHAUSTED", async () => {
    const promoCode = `PAR3_${tag.toUpperCase()}`;
    const pRes = await savePromoCode(ops, null, {
      code: promoCode,
      descriptionId: "Potongan 5000",
      descriptionEn: "5000 off",
      type: "FLAT",
      value: "5000",
      maxDiscount: "0",
      minSubtotal: "10000",
      quotaTotal: 3,
      quotaPerUser: 0,
      isPublic: false,
      newUserOnly: false,
      allowWithFlashSale: false,
      active: true,
    });
    if (!pRes.ok) throw new Error(JSON.stringify(pRes.errors));
    createdPromoIds.push(pRes.id);

    const results = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        createOrder({
          // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
          pin: TEST_PIN,
          pinConfirm: TEST_PIN,
          gameSlug,
          skuCode,
          methodCode: qrisCode,
          account: { userId: `12345${idx}` },
          whatsapp: `62812345600${idx.toString().padStart(2, "0")}`,
          locale: "id",
          idempotencyKey: `b8-par3-${tag}-${idx}-${randomUUID()}`,
          promoCode,
        }),
      ),
    );

    const ok = results.filter((r) => r.ok);
    const fail = results.filter((r) => !r.ok);
    for (const r of ok) if (r.ok) await orderIdOf(r.invoice);

    expect(ok).toHaveLength(3);
    expect(fail).toHaveLength(7);
    for (const f of fail) {
      if (!f.ok) expect(f.code).toBe("PROMO_QUOTA_EXHAUSTED");
    }

    const row = await db.promoCode.findUniqueOrThrow({ where: { id: pRes.id } });
    expect(row.quotaUsed).toBe(3);
    const redemptions = await db.promoRedemption.count({
      where: { promoId: pRes.id, status: "RESERVED" },
    });
    expect(redemptions).toBe(3);
  });

  it("konkurensi flash sale: 8 checkout paralel untuk kuota 2 -> tepat 2 dapat harga flash, sisanya ditolak PRICE_CHANGED", async () => {
    const now = new Date();
    const fRes = await createFlashSale(ops, {
      title: `Flash ${tag}`,
      skuId,
      price: "15000",
      quota: 2,
      startsAt: new Date(now.getTime() - 60_000),
      endsAt: new Date(now.getTime() + 600_000),
      allowPromo: false,
      active: true,
    });
    if (!fRes.ok) throw new Error(JSON.stringify(fRes.errors));
    createdFlashIds.push(fRes.id);

    const results = await Promise.all(
      Array.from({ length: 8 }, (_, idx) =>
        createOrder({
          // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
          pin: TEST_PIN,
          pinConfirm: TEST_PIN,
          gameSlug,
          skuCode,
          methodCode: qrisCode,
          account: { userId: `22345${idx}` },
          whatsapp: `62812346600${idx.toString().padStart(2, "0")}`,
          locale: "id",
          idempotencyKey: `b8-fs-${tag}-${idx}-${randomUUID()}`,
          expectedTotal: 15_000n,
        }),
      ),
    );

    const ok = results.filter((r) => r.ok);
    const fail = results.filter((r) => !r.ok);
    for (const r of ok) {
      if (r.ok) {
        expect(r.total).toBe("15000");
        await orderIdOf(r.invoice);
      }
    }
    expect(ok).toHaveLength(2);
    expect(fail).toHaveLength(6);
    for (const f of fail) {
      if (!f.ok) {
        expect(f.httpStatus).toBe(409);
        expect(f.code).toBe("PRICE_CHANGED");
      }
    }

    const fs = await db.flashSale.findUniqueOrThrow({ where: { id: fRes.id } });
    expect(fs.sold).toBe(2);

    // Nonaktifkan agar tidak memengaruhi tes berikutnya
    await db.flashSale.update({ where: { id: fRes.id }, data: { active: false } });
  });

  it("expire & refund melepas kuota promo + flash sale secara idempoten (tidak pernah minus)", async () => {
    const now = new Date();
    const fRes = await createFlashSale(ops, {
      title: `FlashRel ${tag}`,
      skuId,
      price: "20000",
      quota: 1,
      startsAt: new Date(now.getTime() - 60_000),
      endsAt: new Date(now.getTime() + 600_000),
      allowPromo: true,
      active: true,
    });
    if (!fRes.ok) throw new Error(JSON.stringify(fRes.errors));
    createdFlashIds.push(fRes.id);

    const pCode = `REL_${tag.toUpperCase()}`;
    const pRes = await savePromoCode(ops, null, {
      code: pCode,
      descriptionId: "Diskon 3000",
      descriptionEn: "3000 off",
      type: "FLAT",
      value: "3000",
      maxDiscount: "0",
      minSubtotal: "10000",
      quotaTotal: 1,
      quotaPerUser: 1,
      isPublic: false,
      newUserOnly: false,
      allowWithFlashSale: true,
      active: true,
    });
    if (!pRes.ok) throw new Error(JSON.stringify(pRes.errors));
    createdPromoIds.push(pRes.id);

    // 1. Order lalu kedaluwarsa → melepaskan promo + flash sale
    const o1 = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode,
      methodCode: qrisCode,
      account: { userId: "300001" },
      whatsapp: "6281234990001",
      locale: "id",
      idempotencyKey: `b8-exp-${tag}`,
      promoCode: pCode,
    });
    if (!o1.ok) throw new Error(JSON.stringify(o1));
    expect(o1.total).toBe("17000"); // 20.000 flash - 3.000 promo
    const id1 = await orderIdOf(o1.invoice);

    await db.order.update({ where: { id: id1 }, data: { expiresAt: new Date(Date.now() - 5000) } });
    await expireDueOrders();
    await expireDueOrders(); // Panggil 2x -> idempoten

    const fsAfterExp = await db.flashSale.findUniqueOrThrow({ where: { id: fRes.id } });
    const pAfterExp = await db.promoCode.findUniqueOrThrow({ where: { id: pRes.id } });
    const red1 = await db.promoRedemption.findUniqueOrThrow({ where: { orderId: id1 } });
    expect(fsAfterExp.sold).toBe(0);
    expect(pAfterExp.quotaUsed).toBe(0);
    expect(red1.status).toBe("RELEASED");

    // 2. Klaim ulang setelah dilepas -> berhasil dengan Balance -> FAILED -> refund melepaskan lagi
    const buyer = await makeUser({ tier: "COMMON", balance: 50_000n });
    const o2 = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode,
      methodCode: "BALANCE",
      account: { userId: "300002" },
      whatsapp: "6281234990002",
      locale: "id",
      userId: buyer.id,
      idempotencyKey: `b8-ref-${tag}`,
      promoCode: pCode,
    });
    if (!o2.ok) throw new Error(JSON.stringify(o2));
    const id2 = await orderIdOf(o2.invoice);
    expect((await db.promoRedemption.findUniqueOrThrow({ where: { orderId: id2 } })).status).toBe(
      "USED",
    );

    await db.order.update({ where: { id: id2 }, data: { status: "FAILED" } });
    await refundOrderToBalance(owner, id2, "Gagal kirim");

    const fsAfterRef = await db.flashSale.findUniqueOrThrow({ where: { id: fRes.id } });
    const pAfterRef = await db.promoCode.findUniqueOrThrow({ where: { id: pRes.id } });
    const red2 = await db.promoRedemption.findUniqueOrThrow({ where: { orderId: id2 } });
    expect(fsAfterRef.sold).toBe(0);
    expect(pAfterRef.quotaUsed).toBe(0);
    expect(red2.status).toBe("RELEASED");

    await db.flashSale.update({ where: { id: fRes.id }, data: { active: false } });
  });

  it("memvalidasi seluruh aturan promo PRD §7.7 (minSubtotal, schedule, scope, newUserOnly, flashSale exclusion, userQuota)", async () => {
    const now = new Date();
    const code = `RULE_${tag.toUpperCase()}`;
    const pRes = await savePromoCode(ops, null, {
      code,
      descriptionId: "10% maks 2000",
      descriptionEn: "10% max 2000",
      type: "PERCENT",
      value: "1000",
      maxDiscount: "2000",
      minSubtotal: "25000",
      quotaTotal: 10,
      quotaPerUser: 1,
      isPublic: false,
      newUserOnly: true,
      allowWithFlashSale: false,
      active: true,
      scopeMethodCodes: [qrisCode],
      scopeTiers: ["COMMON"],
    });
    if (!pRes.ok) throw new Error(JSON.stringify(pRes.errors));
    createdPromoIds.push(pRes.id);

    const baseInput = {
      code,
      subtotal: 28_000n,
      categoryId: catId,
      gameId,
      skuId,
      methodCode: qrisCode,
      tier: "COMMON" as const,
      phone: "6281234000011",
      hasFlashSale: false,
      now,
    };

    // Valid
    const okQ = await validateAndQuotePromo(db, baseInput);
    expect(okQ.ok).toBe(true);
    if (okQ.ok) expect(okQ.discount).toBe(2_000n); // 10% dari 28.000 = 2.800, dibatasi 2.000

    // Min subtotal
    expect((await validateAndQuotePromo(db, { ...baseInput, subtotal: 20_000n })).ok).toBe(false);
    // Level di luar cakupan ditolak
    expect(await validateAndQuotePromo(db, { ...baseInput, tier: "RESELLER" })).toMatchObject({
      ok: false,
      code: "INVALID_SCOPE",
    });
    // Scope method salah ditolak
    expect(await validateAndQuotePromo(db, { ...baseInput, methodCode: "BALANCE" })).toMatchObject({
      ok: false,
      code: "INVALID_SCOPE",
    });
    // Flash sale tidak bisa digabung
    expect(await validateAndQuotePromo(db, { ...baseInput, hasFlashSale: true })).toMatchObject({
      ok: false,
      code: "NOT_COMBINABLE_WITH_FLASH_SALE",
    });

    // newUserOnly: user sudah punya 1 order PAID/SUCCESS -> ditolak
    const uPaid = await makeUser({ tier: "COMMON", balance: 100_000n });
    const firstOrder = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode,
      methodCode: "BALANCE",
      account: { userId: "400001" },
      whatsapp: "6281234000022",
      locale: "id",
      userId: uPaid.id,
      idempotencyKey: `b8-paid-${tag}`,
    });
    if (firstOrder.ok) await orderIdOf(firstOrder.invoice);
    expect(await validateAndQuotePromo(db, { ...baseInput, userId: uPaid.id })).toMatchObject({
      ok: false,
      code: "NEW_USER_ONLY",
    });

    // quotaPerUser = 1 dengan WA sama
    const uNew = await makeUser({ tier: "COMMON", points: 1000 });
    const promoOrder = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode,
      methodCode: qrisCode,
      account: { userId: "400002" },
      whatsapp: "6281234000033",
      locale: "id",
      userId: uNew.id,
      pointsUsed: 1000, // gabung promo + poin
      promoCode: code,
      idempotencyKey: `b8-u1-${tag}`,
    });
    if (!promoOrder.ok) throw new Error(JSON.stringify(promoOrder));
    const promoOrdId = await orderIdOf(promoOrder.invoice);
    // 28.000 - 2.000 promo - 1.000 poin = 25.000
    expect(promoOrder.total).toBe("25000");

    // Klaim kedua oleh user yang sama saat masih RESERVED ditolak USER_QUOTA_EXHAUSTED
    expect(await validateAndQuotePromo(db, { ...baseInput, userId: uNew.id })).toMatchObject({
      ok: false,
      code: "USER_QUOTA_EXHAUSTED",
    });

    // Webhook PAID mengubah status PromoRedemption menjadi USED
    const payRow = await db.payment.findFirstOrThrow({ where: { orderId: promoOrdId } });
    const whBody = Buffer.from(
      JSON.stringify({
        eventId: `ev-b8-${uid()}`,
        gatewayRef: payRow.gatewayRef,
        status: "PAID",
        paidAmount: payRow.amount.toString(),
        paidAt: new Date().toISOString(),
      }),
    );
    await processPaymentWebhook(
      "SANDBOX_FAKE",
      whBody,
      new Headers({ "x-sandbox-signature": signSandboxWebhook(whBody) }),
    );
    expect(
      (await db.promoRedemption.findUniqueOrThrow({ where: { orderId: promoOrdId } })).status,
    ).toBe("USED");

    // Jadwal future / expired / inactive
    await db.promoCode.update({
      where: { id: pRes.id },
      data: { startsAt: new Date(Date.now() + 60_000) },
    });
    expect(await validateAndQuotePromo(db, baseInput)).toMatchObject({
      ok: false,
      code: "NOT_STARTED",
    });
    await db.promoCode.update({
      where: { id: pRes.id },
      data: { startsAt: null, endsAt: new Date(Date.now() - 60_000) },
    });
    expect(await validateAndQuotePromo(db, baseInput)).toMatchObject({
      ok: false,
      code: "EXPIRED",
    });
    await db.promoCode.update({ where: { id: pRes.id }, data: { endsAt: null, active: false } });
    expect(await validateAndQuotePromo(db, baseInput)).toMatchObject({
      ok: false,
      code: "INACTIVE",
    });
  });

  it("pencarian alias & typo toleran serta RBAC modul Konten / Katalog", async () => {
    const alRes = await addSearchAlias(ops, { gameId, alias: `sf${tag}` });
    expect(alRes.ok).toBe(true);

    const byAlias = await searchStoreGames({ q: `sf${tag}` });
    expect(byAlias.items.some((g) => g.slug === gameSlug)).toBe(true);

    // Typo tolerance: "Stelar" untuk "Stellar"
    const byTypo = await searchStoreGames({ q: "Stelar" });
    expect(byTypo.items.some((g) => g.slug === gameSlug)).toBe(true);

    // OPS tidak punya content.manage -> ForbiddenError
    await expect(
      updateStoreContentConfig(ops, {
        homeSeo: { id: "x", en: "x" },
        footer: { noteId: "x", noteEn: "x" },
        contactCs: { whatsapp: "", email: "", hoursId: "", hoursEn: "" },
      }),
    ).rejects.toThrow(ForbiddenError);

    // CONTENT punya content.manage
    const pageRes = await saveCmsPage(content, null, {
      slug: `uji-${tag}`,
      titleId: "Halaman Uji",
      titleEn: "Test Page",
      bodyId: "Isi uji coba",
      bodyEn: "Test body",
      metaDescId: "",
      metaDescEn: "",
      status: "ACTIVE",
      startsAt: "",
      endsAt: "",
      sortOrder: 50,
    });
    expect(pageRes.ok).toBe(true);
    if (pageRes.ok) createdPageIds.push(pageRes.id);

    const faqRes = await saveFaq(content, null, {
      category: "promo",
      questionId: `Tanya ${tag}`,
      questionEn: `Ask ${tag}`,
      answerId: "Jawab",
      answerEn: "Answer",
      sortOrder: 50,
      active: true,
    });
    expect(faqRes.ok).toBe(true);
    if (faqRes.ok) createdFaqIds.push(faqRes.id);
  });
});
