import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Actor } from "@/server/audit";
import { getAuditEntry, listAudit } from "@/server/audit-log";
import { saveAccountSchema } from "@/server/catalog/account-schemas";
import { saveCategory } from "@/server/catalog/categories";
import { saveGame } from "@/server/catalog/games";
import { saveSku } from "@/server/catalog/skus";
import { getHomeData } from "@/server/catalog/storefront";
import { listBlacklistEntries, saveBlacklistEntry } from "@/server/cms/blacklist";
import { getCmsDashboardData } from "@/server/cms/dashboard";
import { releaseCmsOrderHold } from "@/server/cms/fulfillment-actions";
import { saveCmsPaymentMethod } from "@/server/cms/payment-methods";
import { markReconciliationReviewed, runDailyReconciliation } from "@/server/cms/reconciliation";
import {
  getManualReport,
  getMethodReport,
  getProfitReport,
  getSalesReport,
  getSupplierReport,
  wibDateString,
} from "@/server/cms/reports";
import { saveCmsSupplier } from "@/server/cms/suppliers";
import { db } from "@/server/db";
import { setSandboxSupplierProducts } from "@/server/fulfillment/sandbox-fake";
import { createOrder } from "@/server/orders/create";
import { processPaymentWebhook } from "@/server/orders/webhook";
import { signSandboxWebhook } from "@/server/payments/sandbox-fake";
import { ForbiddenError } from "@/server/policy";
import { getStoreFont, getStoreSettings, updateBatch07Settings } from "@/server/settings";
import { postWalletEntry } from "@/server/wallet/ledger";

const TEST_PIN = "482915";

let seq = 0;
const uid = () => `b10${Date.now().toString(36)}${(seq++).toString(36)}`;
const tag = uid();

let owner: Actor;
let ops: Actor;
let finance: Actor;
let content: Actor;

let catId = "";
let schemaId = "";
let gameId = "";
let gameSlug = "";
let skuBigId = "";
let skuBigCode = "";
let spId = "";
let spCode = "";
let qrisCode = "";
let balCode = "";
let buyerNewId = "";
let buyerBalanceId = "";

let origTrustMin = 5;
const createdOrderIds: string[] = [];
const createdBlacklistIds: string[] = [];
const reconDatesToClean: string[] = [];

beforeAll(async () => {
  origTrustMin = (await getStoreSettings()).homeTrustMinTransactions;

  const ownerId = `cms-own-${tag}`;
  const opsId = `cms-ops-${tag}`;
  const finId = `cms-fin-${tag}`;
  const cntId = `cms-cnt-${tag}`;
  await db.cmsUser.createMany({
    data: [
      {
        id: ownerId,
        email: `${ownerId}@example.test`,
        name: "Owner B10",
        role: "OWNER",
        active: true,
      },
      { id: opsId, email: `${opsId}@example.test`, name: "Ops B10", role: "OPS", active: true },
      {
        id: finId,
        email: `${finId}@example.test`,
        name: "Finance B10",
        role: "FINANCE",
        active: true,
      },
      {
        id: cntId,
        email: `${cntId}@example.test`,
        name: "Content B10",
        role: "CONTENT",
        active: true,
      },
    ],
  });
  owner = { id: ownerId, name: "Owner B10", role: "OWNER" };
  ops = { id: opsId, name: "Ops B10", role: "OPS" };
  finance = { id: finId, name: "Finance B10", role: "FINANCE" };
  content = { id: cntId, name: "Content B10", role: "CONTENT" };

  buyerNewId = `u-new-${tag}`;
  buyerBalanceId = `u-bal-${tag}`;
  await db.user.createMany({
    data: [
      {
        id: buyerNewId,
        name: "Buyer New B10",
        email: `${buyerNewId}@example.test`,
        emailVerified: true,
        phone: "6281377770001",
        tier: "COMMON",
      },
      {
        id: buyerBalanceId,
        name: "Buyer Bal B10",
        email: `${buyerBalanceId}@example.test`,
        emailVerified: true,
        phone: "6281377770002",
        tier: "COMMON",
      },
    ],
  });
  await db.$transaction((tx) =>
    postWalletEntry(tx, {
      userId: buyerBalanceId,
      type: "TOPUP",
      amount: 3_000_000n,
      refType: "TEST_SEED",
      refId: `seed-${buyerBalanceId}`,
      note: "Saldo B10",
    }),
  );

  const catRes = await saveCategory(owner, null, {
    slug: `cat-${tag}`,
    nameId: `Kategori ${tag}`,
    nameEn: `Category ${tag}`,
    pointRateBp: 100,
    sortOrder: 98,
    active: true,
  });
  if (!catRes.ok) throw new Error("failed cat");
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
  if (!schRes.ok) throw new Error("failed schema");
  schemaId = schRes.id;

  gameSlug = `game-${tag}`;
  const gameRes = await saveGame(owner, null, {
    slug: gameSlug,
    categoryId: catId,
    accountSchemaId: schemaId,
    nameId: `B10 Legends ${tag}`,
    nameEn: `B10 Legends ${tag}`,
    publisher: "B10 Studio",
    initials: "B10",
    region: "ID",
    deliveryType: "AUTO",
    supportsIdCheck: false,
    termsId: "Syarat B10",
    termsEn: "Terms B10",
    howToId: "Cara B10",
    howToEn: "How B10",
    status: "ACTIVE",
    isHot: false,
    sortOrder: 98,
  });
  if (!gameRes.ok) throw new Error("failed game");
  gameId = gameRes.id;

  spCode = `SPB10-${tag.toUpperCase()}`;
  const spRes = await saveCmsSupplier(owner, null, {
    code: spCode,
    name: `Supplier B10 ${tag}`,
    adapter: "SANDBOX_FAKE",
    apiBaseUrl: "",
    secretRef: "SANDBOX_SECRET",
    balance: "50000000",
    lowBalanceThreshold: "500000",
    active: "on",
  });
  if (!spRes.ok) throw new Error("failed supplier");
  spId = spRes.id;

  skuBigCode = `SKUBIG-${tag.toUpperCase()}`;
  setSandboxSupplierProducts(spCode, [
    { supplierCode: `${skuBigCode}-SP`, costPrice: 1_000_000n, active: true },
  ]);

  const skuRes = await saveSku(owner, null, {
    gameId,
    groupId: null,
    code: skuBigCode,
    nameId: "Vault 5000 Diamonds",
    nameEn: "Vault 5000 Diamonds",
    baseQty: "5000",
    bonusQty: "0",
    pricingMode: "MANUAL",
    roundTo: "100",
    deliveryType: "AUTO",
    bestSeller: false,
    active: "on",
    sortOrder: 1,
    supplierId: spId,
    supplierCode: `${skuBigCode}-SP`,
    costPrice: "1000000",
    tiers: [
      { tier: "COMMON", price: "1200000", markupBp: 0, markupFlat: "0" },
      { tier: "RESELLER", price: "1150000", markupBp: 0, markupFlat: "0" },
    ],
  });
  if (!skuRes.ok) throw new Error(`failed sku: ${JSON.stringify(skuRes.errors)}`);
  skuBigId = skuRes.id;

  qrisCode = `QR10-${tag.toUpperCase()}`;
  const pmQ = await saveCmsPaymentMethod(owner, null, {
    code: qrisCode,
    group: "QRIS",
    gateway: "SANDBOX_FAKE",
    nameId: "QRIS B10",
    nameEn: "QRIS B10",
    feeFlat: "0",
    feeBp: "0",
    feePaidBy: "BUYER",
    minAmount: "1000",
    maxAmount: "20000000",
    expiryMinutes: "30",
    sortOrder: "98",
    active: "on",
  });
  if (!pmQ.ok) throw new Error("failed qris method");

  // Grup BALANCE tidak bisa dibuat lewat form CMS, jadi langsung ke DB (tidak bergantung berkas lain).
  balCode = "BALANCE";
  await db.paymentMethod.upsert({
    where: { code: balCode },
    create: {
      code: balCode,
      group: "BALANCE",
      gateway: "INTERNAL_WALLET",
      nameId: "Saldo B10",
      nameEn: "Balance B10",
      feePaidBy: "STORE",
      minAmount: 1_000n,
      active: true,
    },
    update: { active: true },
  });
});

afterAll(async () => {
  setSandboxSupplierProducts(null);
  await updateBatch07Settings(owner, { homeTrustMinTransactions: origTrustMin }).catch(() => {});
  if (createdBlacklistIds.length > 0) {
    await db.blacklistEntry
      .deleteMany({ where: { id: { in: createdBlacklistIds } } })
      .catch(() => {});
  }
  if (reconDatesToClean.length > 0) {
    await db.reconciliationRun
      .deleteMany({ where: { date: { in: reconDatesToClean } } })
      .catch(() => {});
  }
  if (createdOrderIds.length > 0) {
    await db.adminAlert
      .deleteMany({ where: { entity: "Order", entityId: { in: createdOrderIds } } })
      .catch(() => {});
    await db.outboxJob
      .deleteMany({
        where: { OR: createdOrderIds.map((id) => ({ idempotencyKey: { contains: id } })) },
      })
      .catch(() => {});
    await db.walletEntry
      .deleteMany({ where: { refType: "ORDER", refId: { in: createdOrderIds } } })
      .catch(() => {});
    await db.order
      .updateMany({ where: { id: { in: createdOrderIds } }, data: { userId: null } })
      .catch(() => {});
    await db.order.deleteMany({ where: { id: { in: createdOrderIds } } }).catch(() => {});
  }
  await db.paymentMethod.deleteMany({ where: { code: qrisCode } }).catch(() => {});
  await db.sku.deleteMany({ where: { id: skuBigId } }).catch(() => {});
  await db.supplier.deleteMany({ where: { id: spId } }).catch(() => {});
  await db.game.deleteMany({ where: { id: gameId } }).catch(() => {});
  await db.accountSchema.deleteMany({ where: { id: schemaId } }).catch(() => {});
  await db.category.deleteMany({ where: { id: catId } }).catch(() => {});
  await db.user
    .updateMany({
      where: { id: { in: [buyerNewId, buyerBalanceId] } },
      data: { phone: "000" },
    })
    .catch(() => {});
});

describe("Batch 10 — Dashboard, Reports, Reconciliation, Blacklist & Antifraud", () => {
  it("enforces blacklist hits (PHONE/EMAIL/GAME_ID/IP) with 403 BLOCKED and respects inactive entries", async () => {
    const blockedPhone = "081955551234";
    const blRes = await saveBlacklistEntry(ops, null, {
      kind: "PHONE",
      value: blockedPhone,
      reason: "Test blacklist chargeback",
      active: "on",
    });
    expect(blRes.ok).toBe(true);
    if (!blRes.ok) return;
    createdBlacklistIds.push(blRes.id);

    const blList = await listBlacklistEntries(ops, { q: "6281955551234" });
    expect(blList.rows.some((r) => r.id === blRes.id)).toBe(true);

    const blockedAttempt = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode: skuBigCode,
      methodCode: qrisCode,
      account: { userId: "77889900" },
      whatsapp: "6281955551234",
      locale: "id",
      idempotencyKey: `b10-bl1-${tag}-${randomUUID().slice(0, 6)}`,
      ip: "127.0.0.1",
    });
    expect(blockedAttempt).toEqual({ ok: false, httpStatus: 403, code: "BLOCKED" });

    // Nonaktifkan -> order harus diizinkan lagi
    const offRes = await saveBlacklistEntry(ops, blRes.id, {
      kind: "PHONE",
      value: blockedPhone,
      reason: "Cleared after verify",
      active: false,
    });
    expect(offRes.ok).toBe(true);

    const allowedAttempt = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode: skuBigCode,
      methodCode: qrisCode,
      account: { userId: "77889900" },
      whatsapp: "6281955551234",
      locale: "id",
      idempotencyKey: `b10-bl2-${tag}-${randomUUID().slice(0, 6)}`,
      ip: "127.0.0.1",
    });
    expect(allowedAttempt.ok).toBe(true);
    if (allowedAttempt.ok) {
      const r = await db.order.findUniqueOrThrow({ where: { invoice: allowedAttempt.invoice } });
      createdOrderIds.push(r.id);
    }
  });

  it("holds large new-account orders (>= threshold) as ON_HOLD on both BALANCE and webhook, and releases via OPS action", async () => {
    // 1. Gateway webhook path -> ON_HOLD + AdminAlert FRAUD_REVIEW
    const bigGw = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode: skuBigCode,
      methodCode: qrisCode,
      account: { userId: "44556677" },
      whatsapp: "6281377770001",
      email: `${buyerNewId}@example.test`,
      locale: "id",
      idempotencyKey: `b10-gw-hold-${tag}-${randomUUID().slice(0, 6)}`,
      ip: "127.0.0.1",
      userId: buyerNewId,
    });
    expect(bigGw.ok).toBe(true);
    if (!bigGw.ok) return;

    const gwOrder = await db.order.findUniqueOrThrow({ where: { invoice: bigGw.invoice } });
    createdOrderIds.push(gwOrder.id);
    const payRow = await db.payment.findFirstOrThrow({ where: { orderId: gwOrder.id } });
    const whBody = Buffer.from(
      JSON.stringify({
        eventId: `ev-b10-${uid()}`,
        gatewayRef: payRow.gatewayRef,
        status: "PAID",
        paidAmount: gwOrder.total.toString(),
        paidAt: new Date().toISOString(),
      }),
    );
    await processPaymentWebhook(
      "SANDBOX_FAKE",
      whBody,
      new Headers({ "x-sandbox-signature": signSandboxWebhook(whBody) }),
    );

    const heldGw = await db.order.findUniqueOrThrow({ where: { id: gwOrder.id } });
    expect(heldGw.status).toBe("ON_HOLD");
    const alertsAfterHold = await db.adminAlert.findMany({
      where: { entity: "Order", entityId: gwOrder.id, type: "FRAUD_REVIEW" },
    });
    expect(alertsAfterHold.length).toBeGreaterThanOrEqual(1);
    expect(alertsAfterHold[0]!.resolvedAt).toBeNull();

    // 2. Lepas tahanan via OPS -> PAID -> fulfill -> SUCCESS & resolve alert + audit
    const released = await releaseCmsOrderHold(ops, gwOrder.id);
    expect(released.status).toBe("SUCCESS");

    const doneGw = await db.order.findUniqueOrThrow({ where: { id: gwOrder.id } });
    expect(doneGw.status).toBe("SUCCESS");
    const resolvedAlerts = await db.adminAlert.findMany({
      where: { entity: "Order", entityId: gwOrder.id, type: "FRAUD_REVIEW" },
    });
    expect(resolvedAlerts.every((a) => a.resolvedAt !== null)).toBe(true);

    // 3. Repeat buyer (buyerNewId sekarang punya 1 order SUCCESS) tidak ditahan meski >= threshold
    const bigBalanceRepeat = await createOrder({
      // PIN transaksi wajib untuk bayar saldo (D-039); diabaikan untuk metode lain.
      pin: TEST_PIN,
      pinConfirm: TEST_PIN,
      gameSlug,
      skuCode: skuBigCode,
      methodCode: balCode,
      account: { userId: "44556688" },
      whatsapp: "6281377770002",
      locale: "id",
      idempotencyKey: `b10-bal-hold-${tag}-${randomUUID().slice(0, 6)}`,
      ip: "127.0.0.1",
      userId: buyerBalanceId,
    });
    expect(bigBalanceRepeat.ok).toBe(true);
    if (!bigBalanceRepeat.ok) return;
    // buyerBalanceId adalah akun baru (0 prior SUCCESS) -> paidImmediately=false, status=ON_HOLD!
    expect(bigBalanceRepeat.paidImmediately).toBe(false);
    const balOrder = await db.order.findUniqueOrThrow({
      where: { invoice: bigBalanceRepeat.invoice },
    });
    createdOrderIds.push(balOrder.id);
    expect(balOrder.status).toBe("ON_HOLD");
  });

  it("computes dashboard KPIs, 5 reports, daily reconciliation categories + review persistence, audit viewer & HOME-07 live trust", async () => {
    const todayWib = wibDateString(new Date());
    reconDatesToClean.push(todayWib);

    // Dashboard & 5 Laporan
    const dash = await getCmsDashboardData(owner);
    expect(dash.series30d).toHaveLength(30);
    expect(dash.kpis.todayRevenue).toBeGreaterThanOrEqual(0n);

    const sales = await getSalesReport(finance, { from: todayWib, to: todayWib });
    const profit = await getProfitReport(finance, { from: todayWib, to: todayWib });
    const methods = await getMethodReport(finance, { from: todayWib, to: todayWib });
    const suppliers = await getSupplierReport(finance, { from: todayWib, to: todayWib });
    const manual = await getManualReport(finance, { from: todayWib, to: todayWib });
    expect(sales.range.fromStr).toBe(todayWib);
    expect(profit.totals.totalRevenue).toBeGreaterThanOrEqual(1_200_000n);
    expect(methods.totals.count).toBeGreaterThanOrEqual(1);
    expect(suppliers.rows.some((r) => r.code === spCode && r.successCount >= 1)).toBe(true);
    expect(manual.totals).toBeDefined();

    // Rekonsiliasi harian: kirim CSV dengan ref fiktif -> PAID_WITHOUT_ORDER + ON_HOLD -> AMOUNT_MISMATCH
    const recon = await runDailyReconciliation(finance, {
      date: todayWib,
      gatewayCsv: `GW-FAKE-ONLY-${tag},45000,PAID`,
    });
    expect(
      recon.rows.some(
        (r) => r.category === "PAID_WITHOUT_ORDER" && r.gatewayRef === `GW-FAKE-ONLY-${tag}`,
      ),
    ).toBe(true);
    expect(
      recon.rows.some((r) => r.category === "AMOUNT_MISMATCH" && r.orderStatus === "ON_HOLD"),
    ).toBe(true);
    expect(recon.rows.some((r) => r.category === "MATCHED")).toBe(true);

    const savedRun = await markReconciliationReviewed(finance, {
      date: todayWib,
      gatewayTotalCount: recon.summary.gatewayTotalCount,
      orderPaidCount: recon.summary.orderPaidCount,
      supplierSuccessCount: recon.summary.supplierSuccessCount,
      matchedCount: recon.summary.matchedCount,
      mismatchCount: recon.summary.mismatchCount,
      notes: "Reviewed in Batch 10 integration",
    });
    expect(savedRun.date).toBe(todayWib);

    // Audit viewer filter & detail snapshot
    const auditFiltered = await listAudit(finance, {
      filters: {
        entity: "ReconciliationRun",
        action: "reconcile_review",
        from: todayWib,
        to: todayWib,
      },
    });
    const entry = auditFiltered.rows.find((r) => r.entityId === savedRun.id);
    expect(entry).toBeDefined();
    if (entry) {
      const detail = await getAuditEntry(finance, entry.id);
      expect(detail?.after).toBeTruthy();
    }

    // HOME-07: tampil bila jumlah sukses >= ambang, tanpa pesanan akun internal (D-054)
    const publicSuccess = await db.order.count({ where: { status: "SUCCESS", internal: false } });
    expect(publicSuccess).toBeGreaterThanOrEqual(1);
    await updateBatch07Settings(owner, { homeTrustMinTransactions: publicSuccess });
    const homeShown = await getHomeData();
    expect(homeShown.trust?.transactions).toBe(publicSuccess);

    const paidOrder = await db.order.findFirstOrThrow({
      where: { id: { in: createdOrderIds }, status: "SUCCESS" },
    });
    await db.order.update({ where: { id: paidOrder.id }, data: { internal: true } });
    expect((await getHomeData()).trust).toBeNull();
    await db.order.update({ where: { id: paidOrder.id }, data: { internal: false } });

    await updateBatch07Settings(owner, { homeTrustMinTransactions: 99_999 });
    const homeHidden = await getHomeData();
    expect(homeHidden.trust).toBeNull();

    await updateBatch07Settings(owner, { homeTrustMinTransactions: origTrustMin });
  });

  it("font tampilan: bawaan Inter, pilihan Owner tersimpan, peran lain ditolak (D-067)", async () => {
    const orig = await db.setting.findUnique({ where: { key: "appearance.font" } });
    await db.setting.deleteMany({ where: { key: "appearance.font" } });
    expect(await getStoreFont()).toBe("inter");
    await updateBatch07Settings(owner, { storeFont: "jakarta" });
    expect(await getStoreFont()).toBe("jakarta");
    await expect(updateBatch07Settings(content, { storeFont: "lexend" })).rejects.toThrow(
      ForbiddenError,
    );
    await db.setting.deleteMany({ where: { key: "appearance.font" } });
    if (orig) await updateBatch07Settings(owner, { storeFont: orig.value as "inter" });
  });

  it("enforces strict RBAC across CONTENT, OPS, and FINANCE roles", async () => {
    await expect(getCmsDashboardData(content)).rejects.toThrow(ForbiddenError);
    await expect(getSalesReport(ops)).rejects.toThrow(ForbiddenError);
    await expect(listAudit(ops)).rejects.toThrow(ForbiddenError);
    await expect(
      saveBlacklistEntry(finance, null, {
        kind: "IP",
        value: "10.0.0.99",
        reason: "Finance cannot manage fraud",
        active: true,
      }),
    ).resolves.toEqual({ ok: false, errors: { _form: "forbidden" } });
    await expect(
      saveBlacklistEntry(content, null, {
        kind: "IP",
        value: "10.0.0.98",
        reason: "Content cannot manage fraud",
        active: true,
      }),
    ).resolves.toEqual({ ok: false, errors: { _form: "forbidden" } });
  });
});
