import { mkdirSync } from "node:fs";
import path from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { signInCms } from "./helpers/auth";

/**
 * Batch 10 — Dashboard CMS, 5 Laporan, Wizard Rekonsiliasi Harian, Audit Viewer Detail,
 * Blacklist CMS, Penahanan Order Besar Akun Baru (ON_HOLD -> Lepas tahanan), & HOME-07.
 */

const SCREENSHOT_DIR = path.resolve("design/screenshots");
mkdirSync(SCREENSHOT_DIR, { recursive: true });

const isMobile = () => test.info().project.name.startsWith("mobile");

async function checkA11yAndOverflow(page: Page) {
  await page.waitForTimeout(350);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
}

async function shot(page: Page, name: string) {
  const suffix = isMobile() ? "mobile" : "desktop";
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `10-${name}-${suffix}.png`),
    fullPage: false,
  });
}

test.beforeEach(async ({ page }, info) => {
  const n = (info.workerIndex * 71 + info.repeatEachIndex * 19 + Date.now()) % 250;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.10.${n}.${(info.retry + 1) * 5}` });
});

test.describe("Batch 10 — Dashboard, Laporan, Rekonsiliasi, Audit & HOME-07", () => {
  test("HOME-07 fakta nyata, Dashboard 30d, 5 Laporan + CSV, Rekonsiliasi 3 langkah & Detail Audit", async ({
    page,
  }) => {
    test.setTimeout(180_000);

    // 1. Storefront Beranda: HOME-07 Fakta Rusydani Diamond tampil dari DB nyata
    await page.goto("/id");
    const trustRegion = page.getByRole("region", { name: "Fakta Rusydani Diamond" });
    await expect(trustRegion).toBeVisible();
    await checkA11yAndOverflow(page);
    await trustRegion.scrollIntoViewIfNeeded();
    await shot(page, "home-trust");

    // 2. Masuk CMS sebagai Owner
    await signInCms(page, "Owner Demo");

    // Dashboard CMS (/id/cms/dashboard)
    await page.goto("/id/cms/dashboard");
    await expect(page.getByRole("heading", { name: "Ringkasan operasional" })).toBeVisible();
    await expect(page.getByText("Omzet hari ini")).toBeVisible();
    await expect(page.getByText("Laba kotor hari ini")).toBeVisible();
    await expect(page.getByText("Sukses / gagal hari ini")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Perlu tindakan (10 terbaru)" })).toBeVisible();
    await expect(page.locator("svg[role='img']")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Saldo supplier" })).toBeVisible();
    await checkA11yAndOverflow(page);
    await shot(page, "dashboard");

    // 3. 5 Halaman Laporan (/id/cms/reports/*) + ekspor CSV formula-safe
    await page.goto("/id/cms/reports");
    await expect(page.getByRole("heading", { name: "Laporan penjualan" })).toBeVisible();
    await checkA11yAndOverflow(page);
    await shot(page, "reports");

    const csvRes = await page.request.get("/api/cms/export/report-sales?locale=id");
    expect(csvRes.status()).toBe(200);
    expect(await csvRes.text()).toContain("Date,Orders,Success");

    for (const [label, heading] of [
      ["Laba per SKU", "Laba per SKU"],
      ["Per metode bayar", "Per metode bayar"],
      ["Per supplier", "Per supplier"],
      ["Antrean manual & SLA", "Antrean manual & SLA"],
    ] as const) {
      await page.getByTestId("report-tabs").getByRole("link", { name: label }).click();
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    }

    // 4. Wizard Rekonsiliasi 3 langkah
    await page.goto("/id/cms/payments/reconciliation");
    await expect(page.getByRole("heading", { name: "Rekonsiliasi harian" })).toBeVisible();
    const gwRef = `GW-E2E-${Date.now().toString(36).toUpperCase()}`;
    await page.locator("#recon-csv").fill(`${gwRef},25000,PAID`);
    await page.getByRole("button", { name: "Bandingkan data" }).click();

    await expect(page.getByText(gwRef)).toBeVisible();
    await expect(page.getByText("Dibayar tanpa order").first()).toBeVisible();
    await checkA11yAndOverflow(page);
    await shot(page, "reconciliation");

    await page.getByRole("button", { name: "Lanjut" }).click();
    await page.locator("#recon-notes").fill(`E2E catatan rekonsiliasi ${gwRef}`);
    await page.getByRole("button", { name: "Tandai sudah ditinjau" }).click();
    await expect(
      page.getByText("Hasil rekonsiliasi disimpan dan dicatat ke log audit."),
    ).toBeVisible();

    const reconCsv = await page.request.get("/api/cms/export/reconciliation?locale=id");
    expect(reconCsv.status()).toBe(200);

    // 5. Log Audit + halaman detail snapshot JSON
    await page.goto("/id/cms/settings/audit");
    await expect(page.getByRole("heading", { name: "Log audit" })).toBeVisible();
    await page.locator("tbody tr a").first().click();
    await expect(page).toHaveURL(/\/id\/cms\/settings\/audit\/.+/);
    await expect(page.getByText("Snapshot sebelum")).toBeVisible();
    await expect(page.getByText("Snapshot sesudah")).toBeVisible();
    await checkA11yAndOverflow(page);
    await shot(page, "audit");
  });

  test("Blacklist menolak checkout (403) dan order besar akun baru ditahan (ON_HOLD) lalu dilepas", async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    const digits = `${Math.floor(10000000 + Math.random() * 89999999)}`;
    const rawWa = `0819${digits}`;
    const normWa = `62819${digits}`;

    await signInCms(page, "Owner Demo");

    // Turunkan sementara ambang fraud ke 40.000 via Pengaturan Toko UI -> pulihkan di finally!
    await page.goto("/id/cms/settings/store");
    await page.locator("#st-fraud-thresh").fill("40000");
    await page.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByText("Perubahan tersimpan.").first()).toBeVisible();

    try {
      // 1. Tambah Blacklist PHONE di CMS (default Jenis blokir = Nomor WhatsApp)
      await page.goto("/id/cms/customers/blacklist/new");
      await expect(page.getByRole("combobox", { name: "Jenis blokir" })).toHaveValue(
        "Nomor WhatsApp",
      );
      await page.getByRole("textbox", { name: "Nilai yang diblokir" }).fill(rawWa);
      await page.getByRole("textbox", { name: "Alasan" }).fill("E2E blokir nomor uji");
      await page.getByRole("button", { name: "Simpan" }).click();
      await expect(page).toHaveURL(/\/id\/cms\/customers\/blacklist\/c[a-z0-9]+/);
      const blacklistEditUrl = page.url();

      // 2. Uji checkout ditolak karena nomor ada di blacklist (403 BLOCKED — bukti 0819 dinormalisasi ke 62819)
      const blockedApi = await request.post("/api/orders", {
        headers: {
          "idempotency-key": `e2e-bl-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
          "x-forwarded-for": `10.12.${Math.floor(Math.random() * 200)}.5`,
        },
        data: {
          game: "arena-legends",
          sku: "AL-DM-172",
          method: "QRIS",
          account: { userId: "12345678", zoneId: "2345" },
          whatsapp: normWa,
          email: "e2e-buyer@example.test",
          locale: "id",
        },
      });
      expect(blockedApi.status()).toBe(403);
      expect((await blockedApi.json()).status).toBe("BLOCKED");

      // Nonaktifkan entri blacklist (FormPage mulai dalam mode baca -> klik Edit dulu)
      await page.goto(blacklistEditUrl);
      await page.getByRole("button", { name: "Edit" }).click();
      await page
        .locator("label")
        .filter({ has: page.locator("input[name='active']") })
        .click();
      await page.getByRole("button", { name: "Simpan" }).click();
      await expect(page.getByText("Perubahan tersimpan.").first()).toBeVisible();

      // 3. Order >= 40.000 oleh nomor baru -> bayar via sandbox -> jadi ON_HOLD
      const orderRes = await request.post("/api/orders", {
        headers: {
          "idempotency-key": `e2e-hold-${Date.now()}`,
          "x-forwarded-for": `10.13.${Math.floor(Math.random() * 200)}.9`,
        },
        data: {
          game: "arena-legends",
          sku: "AL-DM-172",
          method: "QRIS",
          account: { userId: "12345678", zoneId: "2345" },
          whatsapp: normWa,
          email: `e2e-b10-${digits}@example.test`,
          locale: "id",
        },
      });
      expect(orderRes.status()).toBe(201);
      const { invoice, token } = (await orderRes.json()) as { invoice: string; token: string };

      await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
      await page.getByTestId("sandbox-pay").click();
      await expect(page.getByTestId("sandbox-panel")).toHaveCount(0);

      // 4. Buka CMS Perlu Tindakan -> temukan order ON_HOLD -> klik Lepas tahanan -> SUCCESS
      await page.goto("/id/cms/orders/action");
      await page.getByRole("link", { name: invoice }).first().click();
      await expect(page.getByTestId("cms-order-release-hold")).toBeVisible();
      await page.getByTestId("cms-order-release-hold").click();
      await expect(page.getByText("Selesai").first()).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId("cms-order-release-hold")).toHaveCount(0);
    } finally {
      await page.goto("/id/cms/settings/store");
      await page.locator("#st-fraud-thresh").fill("1000000");
      await page.getByRole("button", { name: "Simpan" }).click();
      await expect(page.getByText("Perubahan tersimpan.").first()).toBeVisible();
    }
  });
});
