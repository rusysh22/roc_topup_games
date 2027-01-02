import { mkdirSync } from "node:fs";
import path from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { closeAutoSummary, signInCms, signUpVerified } from "./helpers/auth";

/**
 * Batch 07 — Aset static/img, isi saldo, checkout Saldo Maple + poin, auto-refund,
 * upgrade Reseller (tier pricing), & modul CMS Pelanggan/Penyesuaian/Refund.
 */

const SCREENSHOT_DIR = path.resolve("design/screenshots");
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.beforeEach(async ({ page }) => closeAutoSummary(page));

const isMobile = () => test.info().project.name.startsWith("mobile");
const buy = (page: Page) => page.getByTestId(isMobile() ? "mobile-buy" : "buy");

/** Bayar pakai saldo wajib PIN; akun baru membuatnya di dialog konfirmasi (D-039). */
async function payWithNewPin(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Konfirmasi pesanan" });
  await dialog.locator("#pin").fill("482915");
  await dialog.locator("#pin-confirm").fill("482915");
  await dialog.getByTestId("pay").click();
}

async function checkA11yAndOverflow(page: Page) {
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
    path: path.join(SCREENSHOT_DIR, `07-${name}-${suffix}.png`),
    fullPage: false,
  });
}

test.describe("Batch 07 — Aset, Dompet, Poin, Tier & CMS", () => {
  test("beranda menampilkan sampul game & banner asli dari /api/media tanpa gambar rusak", async ({
    page,
  }) => {
    const imgErrors: string[] = [];
    page.on("response", (res) => {
      if (res.url().includes("/api/media/") && res.status() >= 400) {
        imgErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto("/id");
    const gameImages = page.locator('img[src*="/api/media/games/"]');
    expect(await gameImages.count()).toBeGreaterThanOrEqual(5);

    // Pastikan setiap gambar media benar-benar dimuat (naturalWidth > 0)
    const brokenCount = await page.evaluate(() => {
      const imgs = Array.from(
        document.querySelectorAll('img[src*="/api/media/"]'),
      ) as HTMLImageElement[];
      return imgs.filter((img) => !img.complete || img.naturalWidth === 0).length;
    });
    expect(brokenCount).toBe(0);
    expect(imgErrors).toEqual([]);
    // Salinan kartu berjalan dikeluarkan dari urutan fokus setelah halaman aktif (hydration).
    await expect(page.locator('[data-marquee-copy] button:not([tabindex="-1"])')).toHaveCount(0);
    await checkA11yAndOverflow(page);
    await shot(page, "home-assets");
  });

  test("pembeli: isi saldo → CSV → beli Saldo Maple → +poin → tukar poin checkout", async ({
    page,
  }) => {
    test.slow();
    await signUpVerified(page, { name: "Pemain B7A" });

    // 1. Isi saldo Rp 250.000 lewat gateway SANDBOX_FAKE & simulator
    await page.goto("/id/account/balance");
    await page.locator("button", { hasText: "Rp 250.000" }).click();
    await page.getByTestId("wallet-topup-submit").click();
    await expect(page.getByTestId("simulate-topup-pay")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("simulate-topup-pay").click();

    await expect(page.getByTestId("wallet-balance-value")).toContainText("250.000", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("wallet-entry-row").first()).toBeVisible();
    await checkA11yAndOverflow(page);
    await shot(page, "account-balance");

    // Ekspor CSV mutasi saldo
    const csvHref = await page.getByTestId("wallet-export-csv").getAttribute("href");
    expect(csvHref).toBeTruthy();
    const csvRes = await page.request.get(csvHref!);
    expect(csvRes.status()).toBe(200);
    const csvBody = await csvRes.text();
    expect(csvBody).toContain("TOPUP");

    // 2. Beli item dengan Saldo Maple (BALANCE) -> auto-fulfill SUKSES & dapat poin
    await page.goto("/id/topup/arena-legends");
    await page.fill("#acc-userId", "12345678");
    await page.fill("#acc-zoneId", "1234");
    await page.locator("[data-sku]").first().click();
    await page.locator('[data-method="BALANCE"]').click();
    await page.fill("#wa", "081234567890");
    await page.fill("#email", "e2e-buyer@example.test");
    await buy(page).click();
    await payWithNewPin(page);

    await expect(page).toHaveURL(/\/id\/order\/INV-/, { timeout: 15_000 });
    await expect(page.getByTestId("order-status-title")).toContainText("Berhasil", {
      timeout: 20_000,
    });
    await expect(page.getByTestId("order-points-earned")).toBeVisible();
    // Angka item & poin harus sejajar walau tinggi gambarnya berbeda.
    const [itemValue, pointValue] = await page
      .locator("dl", { has: page.getByTestId("order-points-earned") })
      .locator("dd")
      .evaluateAll((els) =>
        els.map((el) => {
          const r = el.querySelector("span")!.getBoundingClientRect();
          return { mid: r.top + r.height / 2, box: el.getBoundingClientRect().top };
        }),
      );
    if (itemValue && pointValue && itemValue.box === pointValue.box) {
      expect(Math.abs(itemValue.mid - pointValue.mid)).toBeLessThanOrEqual(1);
    }

    // 3. Cek halaman Poin + Checkout ke-2 memakai "Pakai poin"
    await page.goto("/id/account/points");
    await expect(page.getByTestId("point-entry-row").first()).toBeVisible();
    await checkA11yAndOverflow(page);

    await page.goto("/id/topup/arena-legends");
    await page.fill("#acc-userId", "12345678");
    await page.fill("#acc-zoneId", "1234");
    await page.locator("[data-sku]").first().click();
    await expect(page.getByTestId("points-no-earn")).toBeVisible();
    await expect(page.getByText(/^Cashback \+/).first()).toBeAttached();
    await page.getByTestId("checkout-use-points").check();
    await expect(page.getByText(/^Cashback \+/)).toHaveCount(0);
    await page.locator('[data-method="BALANCE"]').click();
    await checkA11yAndOverflow(page);
    await shot(page, "checkout-points");
  });

  test("pembeli: auto-refund FAILED ke saldo & upgrade Reseller menurunkan harga", async ({
    page,
  }) => {
    test.slow();
    await signUpVerified(page, { name: "Pemain B7B" });

    // Topup Rp 250.000
    await page.goto("/id/account/balance");
    await page.locator("button", { hasText: "Rp 250.000" }).click();
    await page.getByTestId("wallet-topup-submit").click();
    await expect(page.getByTestId("simulate-topup-pay")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("simulate-topup-pay").click();
    await expect(page.getByTestId("wallet-balance-value")).toContainText("250.000", {
      timeout: 15_000,
    });

    // Order FAILED (target 999003) dengan Saldo -> Auto-refund ke saldo (REFUNDED)
    await page.goto("/id/topup/arena-legends");
    const memberPriceText = await page.locator("[data-sku]").first().innerText();
    await page.fill("#acc-userId", "999003");
    await page.fill("#acc-zoneId", "1234");
    await page.locator("[data-sku]").first().click();
    await page.locator('[data-method="BALANCE"]').click();
    await page.fill("#wa", "081234567890");
    await page.fill("#email", "e2e-buyer@example.test");
    await buy(page).click();
    await payWithNewPin(page);
    await expect(page).toHaveURL(/\/id\/order\/INV-/, { timeout: 15_000 });
    await expect(page.getByTestId("order-status-title")).toContainText("Dana dikembalikan", {
      timeout: 20_000,
    });

    if (process.env.NEXT_PUBLIC_FEATURE_RESELLER === "on") {
      // Upgrade ke Reseller menggunakan Saldo -> harga produk berubah turun
      await page.goto("/id/account/reseller");
      await checkA11yAndOverflow(page);
      await shot(page, "account-reseller");
      await page.getByTestId("reseller-method-select").selectOption("BALANCE");
      await page.getByTestId("reseller-apply-btn").click();
      await expect(page.getByTestId("reseller-current-tier")).toContainText("Reseller", {
        timeout: 15_000,
      });

      await page.goto("/id/topup/arena-legends");
      const resellerPriceText = await page.locator("[data-sku]").first().innerText();
      expect(resellerPriceText).not.toBe(memberPriceText);
    } else {
      // D-045: fitur reseller belum aktif → halaman & menu tidak ada.
      const res = await page.goto("/id/account/reseller");
      expect(res?.status()).toBe(404);
      await page.goto("/id/account");
      await expect(page.getByRole("link", { name: "Reseller" })).toHaveCount(0);
    }

    await page.goto("/id/account/orders");
    await checkA11yAndOverflow(page);
  });

  test("CMS Pelanggan, penyesuaian saldo 2 langkah (Ops → Owner), dan Reseller review", async ({
    page,
  }) => {
    test.slow();
    // Buat satu akun pelanggan target
    const { email } = await signUpVerified(page, { name: "Pelanggan CMS" });
    await page.context().clearCookies();

    // Ops masuk CMS & ajukan penyesuaian saldo +Rp 35.000
    await signInCms(page, "Ops Demo");
    await page.goto(`/id/cms/customers?q=${encodeURIComponent(email)}`);
    await expect(page.getByText(email)).toBeVisible();
    await shot(page, "cms-customers");
    await page.locator("tr", { hasText: email }).locator("a").first().click();
    await page.waitForURL(/\/id\/cms\/customers\/.+/, { timeout: 15_000 });
    await page.getByTestId("cms-adjust-amount").fill("35000");
    await page.getByTestId("cms-adjust-reason").fill("Bonus E2E");
    await page.getByTestId("cms-adjust-submit").click();
    await expect(page.getByText("menunggu persetujuan Owner")).toBeVisible({ timeout: 15_000 });

    // Owner masuk CMS & setujui permintaan penyesuaian saldo
    await page.context().clearCookies();
    await signInCms(page, "Owner Demo");
    await page.goto("/id/cms/customers/adjustments");
    await checkA11yAndOverflow(page);
    const pendingRow = page.locator("tr", { hasText: email }).first();
    await expect(pendingRow).toBeVisible();
    await pendingRow.locator("button", { hasText: "Setujui" }).click();
    await expect(pendingRow.getByText("Disetujui")).toBeVisible({ timeout: 15_000 });

    // Cek halaman pengaturan toko & pengajuan reseller di CMS
    await page.goto("/id/cms/settings/store");
    await checkA11yAndOverflow(page);
    await page.goto("/id/cms/customers/resellers");
    await checkA11yAndOverflow(page);
  });
});
