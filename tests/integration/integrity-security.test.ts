import { beforeAll, describe, expect, it } from "vitest";

import { collectPageView, flushPageViews } from "@/server/analytics/collect";
import type { Actor } from "@/server/audit";
import { getWebAnalytics } from "@/server/cms/analytics";
import { getCmsDashboardData } from "@/server/cms/dashboard";
import { getSecurityOverview, listOrderTrail, listSecurityEvents } from "@/server/cms/security";
import { db } from "@/server/db";
import { canonicalJson, sealNewRows } from "@/server/integrity/seal";
import { runIntegrityCheck, type IntegrityIssue } from "@/server/integrity/verify";
import { ForbiddenError } from "@/server/policy";
import { checkTransactionPin, hashPin } from "@/server/account/pin";
import { flushSecurityEvents, recordSecurityEvent } from "@/server/security/events";
import { cleanOldHistory } from "@/server/security/retention";

import { withoutGuard } from "./guards";

/** Segel data (D-076), riwayat serangan & analitik kunjungan (D-077). */
const owner: Actor = { id: "own-seal", name: "Owner", role: "OWNER" };
const ops: Actor = { id: "ops-seal", name: "Ops", role: "OPS" };
const finance: Actor = { id: "fin-seal", name: "Finance", role: "FINANCE" };
const DAY = 86_400_000;

let seq = 0;
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

async function makeOrder() {
  return db.order.create({
    data: {
      invoice: `SEAL-${uid().toUpperCase()}`,
      publicTokenHash: uid(),
      idempotencyKey: uid(),
      phone: "6281234567890",
      subtotal: 25_000n,
      fee: 0n,
      total: 25_000n,
      expiresAt: new Date(Date.now() + 3_600_000),
      events: {
        create: { type: "ORDER_CREATED", toStatus: "AWAITING_PAYMENT", actor: "buyer" },
      },
    },
    include: { events: true },
  });
}

async function issuesOf(...ids: string[]) {
  const check = await runIntegrityCheck("test");
  const found = (check.issues as unknown as IntegrityIssue[]).filter((i) => ids.includes(i.rowId));
  return { check, kinds: found.map((i) => i.kind).sort() };
}

describe("segel data keuangan (D-076)", () => {
  it("urutan kunci tidak mengubah segel, isi mengubahnya", () => {
    expect(canonicalJson({ b: 1n, a: [new Date(0), null] })).toBe(
      canonicalJson({ a: [new Date(0), null], b: 1n }),
    );
    expect(canonicalJson({ a: 1n })).not.toBe(canonicalJson({ a: 2n }));
  });

  it("pesanan asli lolos; nominal yang diubah diam-diam ketahuan", async () => {
    const order = await makeOrder();
    expect((await issuesOf(order.id, order.events[0]!.id)).kinds).toEqual([]);

    await withoutGuard("Order", (tx) =>
      tx.order.update({ where: { id: order.id }, data: { total: 1n } }),
    );
    const { check, kinds } = await issuesOf(order.id);
    expect(kinds).toEqual(["ROW_CHANGED"]);
    expect(check.ok).toBe(false);
    expect(
      await db.adminAlert.findFirst({ where: { type: "INTEGRITY_BROKEN", resolvedAt: null } }),
    ).not.toBeNull();
  });

  it("status yang diganti tanpa jejak & tanpa pembayaran ketahuan", async () => {
    const order = await makeOrder();
    await withoutGuard("Order", (tx) =>
      tx.order.update({ where: { id: order.id }, data: { status: "SUCCESS" } }),
    );
    expect((await issuesOf(order.id)).kinds).toEqual(["PAID_WITHOUT_PAYMENT", "STATUS_MISMATCH"]);
  });

  it("segel dan hasil pemeriksaan tidak bisa diubah atau dihapus", async () => {
    await makeOrder();
    await sealNewRows();
    const seal = await db.integritySeal.findFirstOrThrow();
    await expect(
      db.integritySeal.update({ where: { seq: seal.seq }, data: { rowHash: "x" } }),
    ).rejects.toThrow();
    await expect(db.integritySeal.deleteMany()).rejects.toThrow();
    await expect(db.integrityCheck.deleteMany()).rejects.toThrow();
  });

  it("jejak pesanan menampilkan keadaan segel tiap baris", async () => {
    const order = await makeOrder();
    const before = await listOrderTrail(finance, { q: order.invoice });
    expect(before.rows.map((r) => [r.type, r.seal])).toEqual([["ORDER_CREATED", "PENDING"]]);
    await sealNewRows();
    const after = await listOrderTrail(finance, { q: order.invoice });
    expect(after.rows.map((r) => r.seal)).toEqual(["VALID"]);
    await expect(listOrderTrail(ops)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("riwayat serangan (D-077)", () => {
  const ip = "198.51.100.77";
  const hit = (path = "/id/auth", at = new Date()) =>
    recordSecurityEvent("LOGIN_FAILED", { ip, path, userAgent: "uji", detail: "ab***" }, at);

  it("menggabung kejadian sama, memberi peringatan, dan tidak bisa dihapus", async () => {
    for (let i = 0; i < 30; i++) hit();
    await flushSecurityEvents();
    for (let i = 0; i < 25; i++) hit();
    await flushSecurityEvents();

    const list = await listSecurityEvents(owner, { q: ip });
    expect(list.rows.reduce((n, r) => n + r.count, 0)).toBe(55);
    expect(list.total).toBeLessThanOrEqual(2); // dua baris bila tes melintasi pergantian jam

    const overview = await getSecurityOverview(owner);
    expect(overview.ips.find((r) => r.ip === ip)?.count).toBe(55);
    expect(overview.alerts.some((a) => a.entityId === ip)).toBe(true);
    await expect(getSecurityOverview(finance)).rejects.toBeInstanceOf(ForbiddenError);

    await expect(db.securityEvent.deleteMany({ where: { ip } })).rejects.toThrow();
    await expect(
      db.securityEvent.updateMany({ where: { ip }, data: { count: 1 } }),
    ).rejects.toThrow();
  });

  it("peringatan serangan hanya terlihat Owner di dashboard", async () => {
    const seen = async (actor: Actor) =>
      (await getCmsDashboardData(actor)).alerts.some((a) => ["Ip", "Integrity"].includes(a.entity));
    expect(await seen(owner)).toBe(true);
    expect(await seen(ops)).toBe(false);
  });

  it("pembersihan hanya membuang riwayat yang sudah lewat masa simpan", async () => {
    const old = new Date(Date.now() - 200 * DAY);
    hit("/lama", old);
    await flushSecurityEvents();
    const res = await cleanOldHistory();
    expect(res.securityEvents).toBeGreaterThanOrEqual(1);
    expect(await db.securityEvent.count({ where: { ip, path: "/lama" } })).toBe(0);
    expect(await db.securityEvent.count({ where: { ip } })).toBeGreaterThan(0);
  });
});

describe("analitik web (D-077)", () => {
  const now = new Date("2026-03-10T05:00:00Z");
  const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0";
  const visit = (ip: string, path: string, at = now, referrer = "", ua = UA) =>
    collectPageView(
      new Headers({ "x-forwarded-for": ip, "user-agent": ua, host: "toko.test" }),
      { path, referrer, utm: "" },
      at,
    );

  beforeAll(async () => {
    visit("203.0.113.1", "/id", now, "https://www.google.com/");
    visit("203.0.113.1", "/id/topup/mobile-legends");
    visit("203.0.113.2", "/en/topup/mobile-legends?utm=x");
    // 9 Maret 23.30 WIB: masih hari sebelumnya.
    visit("203.0.113.1", "/id", new Date("2026-03-09T16:30:00Z"));
    await flushPageViews();
  });

  it("robot dan halaman CMS tidak dihitung", () => {
    expect(visit("203.0.113.9", "/id", now, "", "Googlebot/2.1 (+http://google.com)")).toBe(false);
    expect(visit("203.0.113.9", "/id/cms/orders")).toBe(false);
  });

  it("menghitung per hari WIB, halaman, asal, dan corong", async () => {
    const data = await getWebAnalytics(ops, { from: "2026-03-09", to: "2026-03-10" }, now);
    expect(data.series).toEqual([
      { date: "2026-03-09", views: 1, visitors: 1 },
      { date: "2026-03-10", views: 3, visitors: 2 },
    ]);
    expect(data.pages).toContainEqual({ key: "/topup/mobile-legends", views: 2, visitors: 2 });
    expect(data.sources.find((s) => s.key === "google.com")?.views).toBe(1);
    expect(data.hours[12]).toEqual({ key: "12", views: 3 });
    expect(data.funnel).toMatchObject({ visitors: 3, product: 2 });
    await expect(getWebAnalytics(finance)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("IP dan browser tidak ikut tersimpan", async () => {
    const row = await db.pageView.findFirstOrThrow({ where: { createdAt: now } });
    expect(JSON.stringify(row)).not.toMatch(/203\.0\.113|Chrome/);
  });

  it("rentang tanggal ngawur tidak membuat halaman error", async () => {
    const data = await getWebAnalytics(ops, { from: "2026-99-99", to: "2020-01-01" }, now);
    expect(data.range.toStr).toBe("2026-03-10");
    const long = await getWebAnalytics(ops, { from: "2001-01-01", to: "2026-03-10" }, now);
    expect(long.series).toHaveLength(90);
  });
});

describe("PIN saldo", () => {
  it("tebakan serentak tidak melebihi batas percobaan", async () => {
    const user = await db.user.create({
      data: {
        id: `pin-${uid()}`,
        email: `pin-${uid()}@example.test`,
        name: "PIN",
        pinHash: await hashPin("482915"),
      },
    });
    const res = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        checkTransactionPin(user.id, String(100_000 + i), undefined),
      ),
    );
    expect(res.every((r) => !r.ok)).toBe(true);
    expect(await checkTransactionPin(user.id, "482915", undefined)).toMatchObject({
      ok: false,
      code: "PIN_LOCKED",
    });
  });
});
