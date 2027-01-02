import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { signInCms } from "./helpers/auth";

/**
 * E2E Batch 06 — Fulfillment otomatis & antrean manual:
 * - Instant SUCCESS (P7 + serial + reducedMotion + axe)
 * - PENDING (999001) + simulasi callback supplier bertanda tangan
 * - INVALID_TARGET (999003) → P8 failure screen + CS link + axe
 * - Produk MANUAL (`pixel-kingdom`) → PAY-09 antrean & SLA → CMS Kanban (/cms/orders/manual) + upload bukti wajib → buyer SUCCESS
 * - CMS Order detail (`Proses ulang`, `Ganti supplier`, `Tandai sukses manual` wajib bukti, role RBAC CS vs OPS)
 * - CMS Supplier & Pemetaan (`/cms/suppliers`, `/cms/suppliers/mappings`) + Sinkron harga
 */

const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

async function createOrderApi(
  request: Parameters<Parameters<typeof test>[1]>[0]["request"],
  opts: {
    game: string;
    sku: string;
    account: Record<string, string>;
    method?: string;
  },
) {
  const key = `e2e-f6-${opts.sku}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  const res = await request.post("/api/orders", {
    headers: {
      "idempotency-key": key,
      "x-forwarded-for": `10.12.${Math.floor(Math.random() * 200)}.${1 + Math.floor(Math.random() * 200)}`,
    },
    data: {
      game: opts.game,
      sku: opts.sku,
      method: opts.method ?? "QRIS",
      account: opts.account,
      whatsapp: "6281234567890",
      email: "e2e-buyer@example.test",
      locale: "id",
    },
  });
  expect(res.status()).toBe(201);
  return (await res.json()) as { invoice: string; token: string; total: string };
}

test.beforeEach(async ({ page }, info) => {
  const n = (info.workerIndex * 71 + info.repeatEachIndex * 19 + Date.now()) % 250;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.11.${n}.${(info.retry + 1) * 3}` });
});

test.describe("storefront fulfillment states (P7, P8, PAY-09)", () => {
  test("AUTO instant SUCCESS: tampil P7, serial copy, axe, & screenshot", async ({
    page,
    request,
  }) => {
    const { invoice, token } = await createOrderApi(request, {
      game: "arena-legends",
      sku: "AL-DM-172",
      account: { userId: "12345678", zoneId: "2345" },
    });
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
    await page.getByTestId("sandbox-pay").click();
    await expect(page.getByTestId("order-status-title")).toHaveText("Pembayaran diterima");

    // Tunggu outbox 1.2s memicu fulfillment otomatis → SUCCESS
    await expect(page.getByTestId("order-status-title")).toHaveText("Berhasil! Item sudah masuk", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("order-serial")).toContainText("SN-");
    await expect(page.getByRole("link", { name: "Beli lagi" })).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);

    await page.screenshot({ path: "design/screenshots/06-p7-success-1440.png", fullPage: false });
  });

  test("reducedMotion: layar sukses langsung tampil tanpa partikel", async ({ page, request }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { invoice, token } = await createOrderApi(request, {
      game: "arena-legends",
      sku: "AL-DM-86",
      account: { userId: "12345678", zoneId: "2345" },
    });
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
    await page.getByTestId("sandbox-pay").click();
    await expect(page.getByTestId("order-status-title")).toHaveText("Berhasil! Item sudah masuk", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("success-burst")).toHaveCount(0);
  });

  test("PENDING (999001): callback supplier sandbox → SUCCESS", async ({ page, request }) => {
    const { invoice, token } = await createOrderApi(request, {
      game: "arena-legends",
      sku: "AL-DM-86",
      account: { userId: "99900101", zoneId: "2345" },
    });
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
    await page.getByTestId("sandbox-pay").click();
    await expect(page.getByTestId("sandbox-fulfill-success")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("sandbox-fulfill-success").click();

    await expect(page.getByTestId("order-status-title")).toHaveText("Berhasil! Item sudah masuk", {
      timeout: 10_000,
    });
    await expect(page.getByTestId("order-serial")).toContainText("SN-CB-");
  });

  test("INVALID_TARGET (999003): tampil P8 failure, CS button, axe, & mobile 390px", async ({
    page,
    request,
  }) => {
    const { invoice, token } = await createOrderApi(request, {
      game: "arena-legends",
      sku: "AL-DM-86",
      account: { userId: "99900301", zoneId: "2345" },
    });
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
    await page.getByTestId("sandbox-pay").click();

    await expect(page.getByTestId("order-status-title")).toHaveText("Pengiriman gagal", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("contact-cs")).toBeVisible();
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);

    await page.screenshot({ path: "design/screenshots/06-p8-failed-1440.png", fullPage: false });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: "design/screenshots/06-p8-failed-390.png", fullPage: false });
  });
});

test.describe("manual queue PAY-09 & CMS Kanban / Suppliers / Order Actions", () => {
  test("produk MANUAL: PAY-09 antrean & SLA → CMS Kanban wajib bukti → buyer lihat bukti & timeline", async ({
    page,
    request,
  }) => {
    const { invoice, token } = await createOrderApi(request, {
      game: "pixel-kingdom",
      sku: "PK-GM-120",
      account: { userId: "123456789" },
    });
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
    await page.getByTestId("sandbox-pay").click();

    await expect(page.getByTestId("order-status-title")).toHaveText("Sedang diproses tim kami", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("manual-queue-position")).toBeVisible();
    await expect(page.getByTestId("manual-queue-sla")).toBeVisible();
    await page.screenshot({ path: "design/screenshots/06-manual-queue-1440.png", fullPage: false });

    // Buka CMS sebagai Ops Demo
    await signInCms(page, "Ops Demo");
    await page.goto("/id/cms/orders/manual", { waitUntil: "networkidle" });
    await expect(page.getByTestId(`kanban-card-${invoice}`)).toBeVisible();
    await page.screenshot({ path: "design/screenshots/06-cms-kanban-1440.png", fullPage: false });

    // Pindahkan WAITING -> IN_PROGRESS
    await page.getByTestId(`kanban-take-${invoice}`).click();
    await expect(
      page.getByTestId("kanban-col-IN_PROGRESS").getByTestId(`kanban-card-${invoice}`),
    ).toBeVisible({ timeout: 10_000 });

    // Klik Selesaikan → coba submit tanpa file bukti → harus ditolak
    await page.getByTestId(`kanban-done-${invoice}`).click();
    await page.getByTestId("kanban-complete-submit").click();
    await expect(page.getByTestId("kanban-error")).toBeVisible();

    // Unggah bukti PNG → selesai → pindah ke kolom DONE
    await page.getByTestId("kanban-proof-input").setInputFiles({
      name: "bukti-kirim.png",
      mimeType: "image/png",
      buffer: PNG_1PX,
    });
    await page.getByTestId("kanban-complete-submit").click();
    await expect(
      page.getByTestId("kanban-col-DONE").getByTestId(`kanban-card-${invoice}`),
    ).toBeVisible({ timeout: 10_000 });

    // Kembali ke halaman pembeli: status SUCCESS + bukti screenshot tampil
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
    await expect(page.getByTestId("order-status-title")).toHaveText("Berhasil! Item sudah masuk");
    await expect(page.getByTestId("order-proof")).toBeVisible();

    // Bukti kirim hanya terbuka lewat tautan bertanda tangan (D-072)
    const src = await page.locator('img[src*="/api/media/proofs/"]').first().getAttribute("src");
    const signed = await request.get(src!);
    expect(signed.status()).toBe(200);
    expect(signed.headers()["cache-control"]).toContain("no-store");
    expect((await request.get(src!.split("?")[0]!)).status()).toBe(404);
  });

  test("CMS RBAC CS: tidak melihat tombol retry/markSuccess dan ditolak di /cms/suppliers", async ({
    page,
    request,
  }) => {
    const { invoice, token } = await createOrderApi(request, {
      game: "arena-legends",
      sku: "AL-DM-86",
      account: { userId: "99900302", zoneId: "2345" },
    });
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
    await page.getByTestId("sandbox-pay").click();
    await expect(page.getByTestId("order-status-title")).toHaveText("Pengiriman gagal", {
      timeout: 15_000,
    });

    await signInCms(page, "CS Demo");
    await page.goto("/id/cms/orders/action", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: new RegExp(invoice) }).click();
    await expect(page.getByTestId("cms-order-retry")).toHaveCount(0);
    await expect(page.getByTestId("cms-order-mark-success-open")).toHaveCount(0);
    await page.goto("/id/cms/suppliers", { waitUntil: "networkidle" });
    await expect(page.getByText(/Peranmu tidak punya izin untuk tindakan ini/i)).toBeVisible();
  });

  test("CMS Owner: Order Detail retry + mark manual success, & Suppliers + Mappings", async ({
    page,
    request,
  }, info) => {
    const { invoice, token } = await createOrderApi(request, {
      game: "arena-legends",
      sku: "AL-DM-86",
      account: { userId: "99900303", zoneId: "2345" },
    });
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
    await page.getByTestId("sandbox-pay").click();
    await expect(page.getByTestId("order-status-title")).toHaveText("Pengiriman gagal", {
      timeout: 15_000,
    });

    await signInCms(page, "Owner Demo");
    await page.goto("/id/cms/orders/action", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: new RegExp(invoice) }).click();
    await page.getByRole("tab", { name: "Pengiriman" }).click();
    await expect(page.getByTestId("cms-order-retry")).toBeVisible();
    if (info.project.name === "desktop-1440") {
      await page.screenshot({
        path: "design/screenshots/06-cms-order-detail-1440.png",
        fullPage: false,
      });
    }

    // Tandai sukses manual dengan bukti PNG
    await page.getByTestId("cms-order-mark-success-open").click();
    await page.getByTestId("cms-manual-proof-input").setInputFiles({
      name: "manual-proof.png",
      mimeType: "image/png",
      buffer: PNG_1PX,
    });
    await page.getByTestId("cms-manual-submit").click();
    await expect(page.locator("h1").first()).toHaveText(invoice);
    await expect(page.getByTestId("cms-order-mark-success-open")).toHaveCount(0, {
      timeout: 10_000,
    });

    // Suppliers list + Sinkron harga + Pemetaan SKU
    await page.goto("/id/cms/suppliers", { waitUntil: "networkidle" });
    await expect(page.getByText("SANDBOX", { exact: true }).first()).toBeVisible();
    await page.getByTestId("cms-supplier-sync").click();
    await expect(page.getByTestId("cms-supplier-sync-ok")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("cms-supplier-sync")).toBeEnabled({ timeout: 10_000 });
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);
    if (info.project.name === "desktop-1440") {
      await page.screenshot({
        path: "design/screenshots/06-cms-suppliers-1440.png",
        fullPage: false,
      });
    }

    await page.goto("/id/cms/suppliers/mappings", { waitUntil: "networkidle" });
    await expect(page.getByTestId("sku-supplier-form")).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: "design/screenshots/06-cms-mappings-390.png", fullPage: false });
  });
});
