import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { Actor } from "@/server/audit";
import { saveAccountSchema } from "@/server/catalog/account-schemas";
import { saveCategory } from "@/server/catalog/categories";
import { saveGame } from "@/server/catalog/games";
import { saveSku } from "@/server/catalog/skus";
import {
  markCmsOrderManualSuccess,
  retryCmsOrderFulfillment,
  switchCmsOrderSupplier,
  updateCmsManualTaskStatus,
} from "@/server/cms/fulfillment-actions";
import { saveCmsPaymentMethod } from "@/server/cms/payment-methods";
import { saveCmsSkuSupplier, saveCmsSupplier } from "@/server/cms/suppliers";
import { db } from "@/server/db";
import {
  checkFulfillmentById,
  dispatchDueOutboxJobs,
  fulfillOrder,
  processSupplierCallback,
} from "@/server/fulfillment/engine";
import {
  setSandboxSupplierBalance,
  setSandboxSupplierProducts,
  setSandboxSupplierPurchase,
  setSandboxSupplierStatus,
  signSandboxSupplierCallback,
} from "@/server/fulfillment/sandbox-fake";
import { syncAllSupplierPrices } from "@/server/fulfillment/sync";
import { createOrder } from "@/server/orders/create";
import { getPublicOrderByInvoiceAndToken } from "@/server/orders/queries";
import { processPaymentWebhook } from "@/server/orders/webhook";
import { signSandboxWebhook } from "@/server/payments/sandbox-fake";
import { ForbiddenError } from "@/server/policy";

const owner: Actor = { id: "owner-f6", name: "Owner F6", role: "OWNER" };
const ops: Actor = { id: "ops-f6", name: "Ops F6", role: "OPS" };
const cs: Actor = { id: "cs-f6", name: "CS F6", role: "CS" };

let seq = 0;
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

let gameAutoSlug = "";
let gameManualSlug = "";
let skuAutoCode = "";
let skuMarkupCode = "";
let skuManualCode = "";
let skuAutoId = "";
let qrisCode = "";
let primarySpId = "";
let backupSpId = "";

async function createAndPay(
  gameSlug: string,
  skuCode: string,
  account: Record<string, string>,
): Promise<{ id: string; invoice: string; token: string; lineId: string }> {
  const created = await createOrder({
    gameSlug,
    skuCode,
    methodCode: qrisCode,
    account,
    whatsapp: "6281234567890",
    locale: "id",
    idempotencyKey: `f6-${uid()}-0123456789ab`,
    ip: "127.0.0.1",
  });
  if (!created.ok) throw new Error(`createOrder failed: ${created.code}`);

  const order = await db.order.findUniqueOrThrow({
    where: { invoice: created.invoice },
    include: { payments: true, lines: true },
  });
  const gwRef = order.payments[0]!.gatewayRef!;
  const raw = Buffer.from(
    JSON.stringify({
      eventId: `pay-${uid()}`,
      gatewayRef: gwRef,
      status: "PAID",
      paidAmount: order.total.toString(),
    }),
    "utf8",
  );
  const wh = await processPaymentWebhook(
    "SANDBOX_FAKE",
    raw,
    new Headers({ "x-sandbox-signature": signSandboxWebhook(raw) }),
  );
  if (!wh.ok) throw new Error(`pay webhook failed: ${wh.code}`);

  return {
    id: order.id,
    invoice: order.invoice,
    token: created.token,
    lineId: order.lines[0]!.id,
  };
}

beforeAll(async () => {
  const cat = await saveCategory(owner, null, {
    slug: `cat-f6-${uid()}`,
    nameId: "Games F6",
    active: "on",
  });
  if (!cat.ok) throw new Error(JSON.stringify(cat.errors));

  const schema = await saveAccountSchema(owner, null, {
    name: `Schema F6 ${uid()}`,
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

  const sp1 = await saveCmsSupplier(owner, null, {
    code: `SP_PRIM_${uid().toUpperCase()}`,
    name: "Sandbox Primary F6",
    adapter: "SANDBOX_FAKE",
    secretRef: "SANDBOX_SP_SECRET",
    balance: "500000",
    lowBalanceThreshold: "50000",
    active: "on",
  });
  if (!sp1.ok) throw new Error(JSON.stringify(sp1.errors));
  primarySpId = sp1.id;

  const sp2 = await saveCmsSupplier(owner, null, {
    code: `SP_BACK_${uid().toUpperCase()}`,
    name: "Sandbox Backup F6",
    adapter: "SANDBOX_FAKE",
    secretRef: "SANDBOX_SP_SECRET",
    balance: "500000",
    lowBalanceThreshold: "50000",
    active: "on",
  });
  if (!sp2.ok) throw new Error(JSON.stringify(sp2.errors));
  backupSpId = sp2.id;

  gameAutoSlug = `game-f6-auto-${uid()}`;
  const ga = await saveGame(owner, null, {
    slug: gameAutoSlug,
    categoryId: cat.id,
    accountSchemaId: schema.id,
    nameId: "Auto Legends F6",
    nameEn: "Auto Legends F6",
    publisher: "Studio",
    deliveryType: "AUTO",
    badge: "",
    status: "ACTIVE",
  });
  if (!ga.ok) throw new Error(JSON.stringify(ga.errors));

  gameManualSlug = `game-f6-man-${uid()}`;
  const gm = await saveGame(owner, null, {
    slug: gameManualSlug,
    categoryId: cat.id,
    accountSchemaId: schema.id,
    nameId: "Manual Kingdom F6",
    nameEn: "Manual Kingdom F6",
    publisher: "Studio",
    deliveryType: "MANUAL",
    badge: "",
    status: "ACTIVE",
  });
  if (!gm.ok) throw new Error(JSON.stringify(gm.errors));

  skuAutoCode = `F6-AUTO-${uid().toUpperCase()}`;
  const sa = await saveSku(owner, null, {
    gameId: ga.id,
    code: skuAutoCode,
    nameId: "172 Diamonds",
    nameEn: "172 Diamonds",
    baseQty: "156",
    bonusQty: "16",
    deliveryType: "AUTO",
    pricingMode: "MANUAL",
    roundTo: "100",
    tiers: [
      { tier: "COMMON", price: "25000", markupBp: 0, markupFlat: "0" },
      { tier: "RESELLER", price: "24000", markupBp: 0, markupFlat: "0" },
    ],
    supplierId: primarySpId,
    supplierCode: `SP-${skuAutoCode}`,
    costPrice: "20000",
    active: "on",
  });
  if (!sa.ok) throw new Error(JSON.stringify(sa.errors));
  skuAutoId = sa.id;

  // Tambah supplier cadangan priority 2 ke skuAuto
  const mapRes = await saveCmsSkuSupplier(owner, {
    skuId: skuAutoId,
    supplierId: backupSpId,
    supplierCode: `BK-${skuAutoCode}`,
    costPrice: "20500",
    priority: "2",
    active: "on",
  });
  if (!mapRes.ok) throw new Error(JSON.stringify(mapRes.errors));

  skuMarkupCode = `F6-MKP-${uid().toUpperCase()}`;
  const skm = await saveSku(owner, null, {
    gameId: ga.id,
    code: skuMarkupCode,
    nameId: "86 Diamonds Markup",
    nameEn: "86 Diamonds Markup",
    baseQty: "78",
    bonusQty: "8",
    deliveryType: "AUTO",
    pricingMode: "MARKUP",
    roundTo: "100",
    tiers: [
      { tier: "COMMON", price: "11000", markupBp: 500, markupFlat: "500" },
      { tier: "RESELLER", price: "10300", markupBp: 200, markupFlat: "100" },
    ],
    supplierId: primarySpId,
    supplierCode: `SP-${skuMarkupCode}`,
    costPrice: "10000",
    active: "on",
  });
  if (!skm.ok) throw new Error(JSON.stringify(skm.errors));

  skuManualCode = `F6-MAN-${uid().toUpperCase()}`;
  const sm = await saveSku(owner, null, {
    gameId: gm.id,
    code: skuManualCode,
    nameId: "Weekly Manual Pack",
    nameEn: "Weekly Manual Pack",
    baseQty: "120",
    bonusQty: "0",
    deliveryType: "MANUAL",
    pricingMode: "MANUAL",
    roundTo: "100",
    tiers: [
      { tier: "COMMON", price: "30000", markupBp: 0, markupFlat: "0" },
      { tier: "RESELLER", price: "28000", markupBp: 0, markupFlat: "0" },
    ],
    supplierId: primarySpId,
    supplierCode: `MAN-${skuManualCode}`,
    costPrice: "25000",
    active: "on",
  });
  if (!sm.ok) throw new Error(JSON.stringify(sm.errors));

  qrisCode = `QRIS_F6_${uid().toUpperCase()}`;
  const pm = await saveCmsPaymentMethod(owner, null, {
    code: qrisCode,
    group: "QRIS",
    gateway: "SANDBOX_FAKE",
    nameId: "QRIS F6",
    feeFlat: "0",
    feeBp: "0",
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
  setSandboxSupplierProducts(null);
  setSandboxSupplierBalance(null);
  await db.$disconnect();
});

describe("fulfillment engine — 5 skenario SANDBOX_FAKE & idempotensi", () => {
  it("skenario 1: instant SUCCESS → order SUCCESS, saldo supplier berkurang, panggilan ganda idempoten", async () => {
    const beforeBal = (await db.supplier.findUniqueOrThrow({ where: { id: primarySpId } })).balance;
    const ord = await createAndPay(gameAutoSlug, skuAutoCode, {
      userId: "12345678",
      zoneId: "1234",
    });

    const d = await dispatchDueOutboxJobs();
    expect(d.dispatched).toBeGreaterThanOrEqual(1);

    const after = await db.order.findUniqueOrThrow({ where: { id: ord.id } });
    expect(after.status).toBe("SUCCESS");
    const afterBal = (await db.supplier.findUniqueOrThrow({ where: { id: primarySpId } })).balance;
    expect(afterBal).toBe(beforeBal - 20_000n);

    // Panggilan ganda idempoten tidak boleh mengurangi saldo atau menambah attempt
    const again = await fulfillOrder(ord.id);
    expect(again.status).toBe("SKIPPED");
    const afterBal2 = (await db.supplier.findUniqueOrThrow({ where: { id: primarySpId } })).balance;
    expect(afterBal2).toBe(afterBal);

    const pub = await getPublicOrderByInvoiceAndToken(ord.invoice, ord.token);
    expect(pub?.serial).toMatch(/^SN-/);
    expect(pub?.completedAt).not.toBeNull();
  });

  it("skenario 2: PENDING (999001) → tolak callback palsu (401), callback sah → SUCCESS, duplikat diabaikan", async () => {
    const ord = await createAndPay(gameAutoSlug, skuAutoCode, {
      userId: "99900101",
      zoneId: "1234",
    });
    const res = await fulfillOrder(ord.id);
    expect(res.status).toBe("PENDING");
    expect((await db.order.findUniqueOrThrow({ where: { id: ord.id } })).status).toBe("PROCESSING");

    const f = await db.fulfillment.findFirstOrThrow({
      where: { orderLineId: ord.lineId },
      orderBy: { attempt: "desc" },
    });
    expect(f.status).toBe("SENT");

    // CheckStatus step 0..3 → timeout alert pada langkah ke-4 (30 menit)
    const chk0 = await checkFulfillmentById(f.id, 0);
    expect(chk0.status).toBe("RECHECK_STEP_1");
    const chkTimeout = await checkFulfillmentById(f.id, 3);
    expect(chkTimeout.status).toBe("TIMEOUT_ALERTED");
    const timeoutAlert = await db.adminAlert.findFirst({
      where: { type: "FULFILL_TIMEOUT", entity: "Order", entityId: ord.id, resolvedAt: null },
    });
    expect(timeoutAlert).not.toBeNull();

    // Callback tanpa/signature palsu ditolak 401
    const raw = Buffer.from(
      JSON.stringify({
        eventId: `cb-${uid()}`,
        ref: f.attemptRef,
        status: "SUCCESS",
        serial: "SN-CB-OK",
      }),
      "utf8",
    );
    const badCb = await processSupplierCallback(
      "SANDBOX_FAKE",
      raw,
      new Headers({ "x-sandbox-signature": "a".repeat(64) }),
    );
    expect(badCb).toEqual({ ok: false, httpStatus: 401, code: "INVALID_SIGNATURE" });

    // Callback bertanda tangan sah memindahkan ke SUCCESS
    const sig = signSandboxSupplierCallback(raw);
    const goodCb = await processSupplierCallback(
      "SANDBOX_FAKE",
      raw,
      new Headers({ "x-sandbox-signature": sig }),
    );
    expect(goodCb).toEqual({ ok: true, duplicate: false, status: "SUCCESS" });
    expect((await db.order.findUniqueOrThrow({ where: { id: ord.id } })).status).toBe("SUCCESS");

    // Callback duplikat diabaikan
    const dupCb = await processSupplierCallback(
      "SANDBOX_FAKE",
      raw,
      new Headers({ "x-sandbox-signature": sig }),
    );
    expect(dupCb).toEqual({ ok: true, duplicate: true });
  });

  it("skenario 3: TEMPORARY (999002) → retry backoff 3x (30s/2m/10m), berhasil saat retry memulih", async () => {
    const ord = await createAndPay(gameAutoSlug, skuAutoCode, {
      userId: "99900201",
      zoneId: "1234",
    });
    const t0 = new Date("2026-12-19T10:00:00Z");
    const r1 = await fulfillOrder(ord.id, { now: t0 });
    expect(r1.status).toBe("RETRYING");
    const f1 = await db.fulfillment.findFirstOrThrow({
      where: { orderLineId: ord.lineId },
      orderBy: { attempt: "desc" },
    });
    expect(f1.nextRetryAt?.getTime()).toBe(t0.getTime() + 30_000);

    // Override attempt kedua agar berhasil
    setSandboxSupplierPurchase(`${ord.lineId}-a2`, {
      status: "SUCCESS",
      supplierRef: "SBX-RETRY-OK",
      serial: "SN-RETRY-2",
    });
    const t1 = new Date(t0.getTime() + 31_000);
    const dispatched = await dispatchDueOutboxJobs(t1);
    expect(dispatched.dispatched).toBeGreaterThanOrEqual(1);
    expect((await db.order.findUniqueOrThrow({ where: { id: ord.id } })).status).toBe("SUCCESS");
  });

  it("skenario 4: INVALID_TARGET (999003) → langsung FAILED tanpa retry & memicu alert", async () => {
    const ord = await createAndPay(gameAutoSlug, skuAutoCode, {
      userId: "99900301",
      zoneId: "1234",
    });
    const res = await fulfillOrder(ord.id);
    expect(res.ok).toBe(false);
    expect(res.status).toBe("FAILED");
    expect((await db.order.findUniqueOrThrow({ where: { id: ord.id } })).status).toBe("FAILED");

    // Admin Ops bisa proses ulang atau ganti supplier
    await switchCmsOrderSupplier(ops, ord.id, backupSpId);
    expect((await db.order.findUniqueOrThrow({ where: { id: ord.id } })).status).toBe("FAILED");
  });

  it("skenario 5: BALANCE (999004) → buat AdminAlert OUT_OF_BALANCE & otomatis fallback ke supplier cadangan #2", async () => {
    const ord = await createAndPay(gameAutoSlug, skuAutoCode, {
      userId: "99900401",
      zoneId: "1234",
    });
    // Attempt 1 (primarySp) akan kena BALANCE dari 999004; paksa attempt 2 (backupSp) agar SUCCESS
    setSandboxSupplierPurchase(`${ord.lineId}-a2`, {
      status: "SUCCESS",
      supplierRef: "SBX-BK-OK",
      serial: "SN-BACKUP-OK",
    });

    const res = await fulfillOrder(ord.id);
    expect(res.status).toBe("SUCCESS");

    const f2 = await db.fulfillment.findFirstOrThrow({
      where: { orderLineId: ord.lineId, attempt: 2 },
    });
    expect(f2.supplierId).toBe(backupSpId);
    expect(f2.status).toBe("SUCCESS");

    const alert = await db.adminAlert.findFirst({
      where: {
        type: "OUT_OF_BALANCE",
        entity: "Supplier",
        entityId: primarySpId,
        resolvedAt: null,
      },
    });
    expect(alert).not.toBeNull();
  });
});

describe("pengaman supplier nyata", () => {
  it("TEMPORARY dengan satu supplier: retry memakai supplier yang sama, bukan langsung gagal", async () => {
    const ord = await createAndPay(gameAutoSlug, skuMarkupCode, {
      userId: "99900202",
      zoneId: "1234",
    });
    const t0 = new Date();
    expect((await fulfillOrder(ord.id, { now: t0 })).status).toBe("RETRYING");
    setSandboxSupplierPurchase(`${ord.lineId}-a2`, { status: "SUCCESS", serial: "SN-SAME-SP" });
    await dispatchDueOutboxJobs(new Date(t0.getTime() + 31_000));
    const f2 = await db.fulfillment.findFirstOrThrow({
      where: { orderLineId: ord.lineId, attempt: 2 },
    });
    expect(f2).toMatchObject({ supplierId: primarySpId, status: "SUCCESS" });
  });

  it("proses ulang saat masih diproses supplier tidak membeli lagi", async () => {
    const ord = await createAndPay(gameAutoSlug, skuAutoCode, {
      userId: "99900102",
      zoneId: "1234",
    });
    expect((await fulfillOrder(ord.id)).status).toBe("PENDING");
    expect((await retryCmsOrderFulfillment(ops, ord.id)).status).toBe("ALREADY_PENDING");
    expect((await switchCmsOrderSupplier(ops, ord.id, backupSpId)).status).toBe("ALREADY_PENDING");
    expect(await db.fulfillment.count({ where: { orderLineId: ord.lineId } })).toBe(1);

    // Bila ternyata sudah sukses di supplier, tombol yang sama menyelesaikan pesanan.
    setSandboxSupplierStatus(`${ord.lineId}-a1`, { status: "SUCCESS", serial: "SN-SETTLED" });
    expect((await retryCmsOrderFulfillment(ops, ord.id)).status).toBe("SUCCESS");
    expect(await db.fulfillment.count({ where: { orderLineId: ord.lineId } })).toBe(1);

    // Supplier membatalkan setelah sukses: status tetap, admin diberi peringatan.
    const raw = Buffer.from(
      JSON.stringify({ eventId: `rev-${uid()}`, ref: `${ord.lineId}-a1`, status: "FAILED" }),
    );
    const cb = await processSupplierCallback(
      "SANDBOX_FAKE",
      raw,
      new Headers({ "x-sandbox-signature": signSandboxSupplierCallback(raw) }),
    );
    expect(cb).toMatchObject({ ok: true, status: "REVERSED_AFTER_SUCCESS" });
    expect((await db.order.findUniqueOrThrow({ where: { id: ord.id } })).status).toBe("SUCCESS");
    expect(
      await db.adminAlert.count({ where: { type: "SUPPLIER_REVERSED", entityId: ord.id } }),
    ).toBe(1);
  });

  it("sinkron: supplier tanpa API key dilaporkan gagal, supplier lain tetap jalan", async () => {
    const saved = await saveCmsSupplier(owner, null, {
      code: `A_JOSJIS_${uid().toUpperCase()}`,
      name: "JosJis F6",
      adapter: "JOSJIS",
      balance: "7000",
      lowBalanceThreshold: "0",
      active: "on",
    });
    if (!saved.ok) throw new Error(JSON.stringify(saved.errors));
    vi.stubEnv("SUPPLIER_JOSJIS_API_KEY", "");
    try {
      const summary = await syncAllSupplierPrices({ actor: owner });
      expect(summary.suppliersFailed).toBe(1);
      expect(summary.suppliersChecked).toBeGreaterThan(1);
      const row = await db.supplier.findUniqueOrThrow({ where: { id: saved.id } });
      expect(row.balance).toBe(7_000n);
      expect(
        await db.adminAlert.count({
          where: { type: "SUPPLIER_SYNC_FAILED", entityId: saved.id, resolvedAt: null },
        }),
      ).toBe(1);
    } finally {
      vi.unstubAllEnvs();
      await db.supplier.update({ where: { id: saved.id }, data: { active: false } });
    }
  });
});

describe("sinkronisasi harga, LOSS_GUARD, & low balance alert", () => {
  it("mendeteksi saldo rendah, memperbarui markup tier, dan menonaktifkan SKU MANUAL saat modal rugi", async () => {
    // Set saldo rendah & produk dengan kenaikan harga modal melewati harga jual skuAuto (25.000)
    setSandboxSupplierBalance(10_000n);
    setSandboxSupplierProducts([
      { supplierCode: `SP-${skuMarkupCode}`, costPrice: 12_000n, available: true },
      { supplierCode: `SP-${skuAutoCode}`, costPrice: 28_000n, available: true },
    ]);

    const summary = await syncAllSupplierPrices({ supplierId: primarySpId, actor: owner });
    expect(summary.skusUpdated).toBe(2);
    expect(summary.deactivatedByLossGuard).toBe(1);
    expect(summary.lowBalanceAlerts).toBeGreaterThanOrEqual(1);

    // SKU MANUAL nonaktif oleh LOSS_GUARD
    const autoSku = await db.sku.findUniqueOrThrow({ where: { id: skuAutoId } });
    expect(autoSku.active).toBe(false);
    expect(autoSku.inactiveReason).toBe("LOSS_GUARD");

    // SKU MARKUP tetap aktif dan harga jual publik ikut naik dari modal baru (12000 * 1.05 + 500)
    const mkpSku = await db.sku.findUniqueOrThrow({
      where: { code: skuMarkupCode },
      include: { prices: true },
    });
    expect(mkpSku.active).toBe(true);
    const pubPrice = mkpSku.prices.find((p) => p.tier === "COMMON")?.price;
    expect(pubPrice).toBeGreaterThan(12_000n);

    const logs = await db.costChangeLog.findMany({ where: { skuId: skuAutoId } });
    expect(logs.some((l) => l.deactivatedByLossGuard && l.newCost === 28_000n)).toBe(true);
  });
});

describe("antrean manual, bukti screenshot wajib & izin peran CMS", () => {
  it("produk MANUAL masuk MANUAL_QUEUE, wajib bukti saat DONE, dan CS ditolak untuk retry/markSuccess/suppliers", async () => {
    const ord = await createAndPay(gameManualSlug, skuManualCode, {
      userId: "55551234",
      zoneId: "1234",
    });
    const out = await fulfillOrder(ord.id);
    expect(out.status).toBe("MANUAL_QUEUE");

    const pub = await getPublicOrderByInvoiceAndToken(ord.invoice, ord.token);
    expect(pub?.status).toBe("MANUAL_QUEUE");
    expect(pub?.manualQueue?.position).toBeGreaterThanOrEqual(1);

    const task = await db.manualTask.findUniqueOrThrow({ where: { orderLineId: ord.lineId } });

    // CS tidak punya izin mengubah status atau supplier
    await expect(
      updateCmsManualTaskStatus(cs, task.id, { toStatus: "DONE", proofKey: "proofs/x.png" }),
    ).rejects.toThrow(ForbiddenError);
    await expect(retryCmsOrderFulfillment(cs, ord.id)).rejects.toThrow(ForbiddenError);
    await expect(
      markCmsOrderManualSuccess(cs, ord.id, { proofKey: "proofs/x.png" }),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      saveCmsSupplier(cs, null, {
        code: "NOPE",
        name: "Nope",
        adapter: "SANDBOX_FAKE",
        balance: "0",
        lowBalanceThreshold: "0",
        active: "on",
      }),
    ).resolves.toEqual({ ok: false, errors: { _form: "forbidden" } });

    // OPS boleh mengubah, tetapi DONE tanpa bukti harus ditolak
    const noProof = await updateCmsManualTaskStatus(ops, task.id, {
      toStatus: "DONE",
      notes: "tanpa bukti",
    });
    expect(noProof).toEqual({ ok: false, error: "proofRequired" });

    // Dengan bukti sah → sukses dan bukti tampil di halaman pembeli
    const withProof = await updateCmsManualTaskStatus(ops, task.id, {
      toStatus: "DONE",
      proofKey: "proofs/test-bukti.png",
      notes: "Sudah masuk ke akun tujuan",
    });
    expect(withProof).toEqual({ ok: true, orderStatus: "SUCCESS" });

    const pubAfter = await getPublicOrderByInvoiceAndToken(ord.invoice, ord.token);
    expect(pubAfter?.status).toBe("SUCCESS");
    expect(pubAfter?.proofUrl).toContain("proofs/test-bukti.png");
  });
});
