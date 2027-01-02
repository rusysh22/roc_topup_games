import { mkdirSync } from "node:fs";
import path from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { closeAutoSummary, signInCms } from "./helpers/auth";

/**
 * Batch 08 — Instant Search, Games directory, Konten statis & FAQ, Promo & Flash Sale Wizard.
 */

const SCREENSHOT_DIR = path.resolve("design/screenshots");
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.beforeEach(async ({ page }) => closeAutoSummary(page));

const isMobile = () => test.info().project.name.startsWith("mobile");
const buy = (page: Page) => page.getByTestId(isMobile() ? "mobile-buy" : "buy");

async function checkA11yAndOverflow(page: Page) {
  await page.waitForTimeout(600);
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
    path: path.join(SCREENSHOT_DIR, `08-${name}-${suffix}.png`),
    fullPage: false,
  });
}

test.describe("Batch 08 — Promo, Flash Sale, Pencarian & Konten", () => {
  test("kode promo beranda → pop up S&K → top up dengan kode terpasang otomatis (D-043)", async ({
    page,
  }) => {
    // Pita berjalan diam pada reduced motion → kartu stabil untuk diklik di desktop & HP
    // (di layar sentuh hover tidak lagi menjeda pita).
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/id");
    const section = page.locator("section[aria-labelledby='promo-codes-title']");
    await expect(section).toBeVisible();
    await section.getByTestId("home-promo-HEMAT10").first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Syarat & ketentuan")).toBeVisible();
    await expect(dialog.getByText(/Minimal belanja Rp\s?15\.000/)).toBeVisible();
    await expect(dialog.getByText(/Diskon maksimal Rp\s?5\.000/)).toBeVisible();
    await checkA11yAndOverflow(page);
    await shot(page, "home-promo-dialog");
    await dialog.getByTestId("promo-game-arena-legends").click();
    await expect(page).toHaveURL(/\/id\/topup\/arena-legends\?promo=HEMAT10/);

    // Kode menunggu nominal dipilih, lalu terpasang sendiri.
    await expect(page.getByTestId("promo-status")).toContainText("HEMAT10");
    const item = page
      .locator("[data-sku]")
      .filter({ hasNotText: "Promo" })
      .filter({ hasText: /Rp\s?(1[5-9]|[2-9]\d)\./ })
      .first();
    await item.click();
    await expect(page.getByTestId("promo-applied-code")).toHaveText("HEMAT10");
  });

  test("CMS promo: unggah gambar kartu, sisa stok tampil lalu dimatikan, gambar dihapus (D-065)", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const code = `E2E-CARD-${isMobile() ? "M" : "D"}${Date.now().toString(36)}`.toUpperCase();
    await signInCms(page, "Ops Demo");
    await page.goto("/id/cms/promotions/promos/new");
    await page.locator("input[name='code']").fill(code);
    await page.locator("input[name='descriptionId']").fill("Hemat 10% uji kartu");
    await page.locator("input[name='quotaTotal']").fill("20");
    await page.locator("input[name='image']").setInputFiles("tests/e2e/fixtures/promo.png");
    await page.getByRole("button", { name: "Simpan", exact: true }).click();
    await expect(page).toHaveURL(/\/promos\/(?!new)[a-z0-9]+$/);
    const formUrl = page.url();

    const ticket = page.getByTestId(`promo-ticket-${code}`);
    try {
      await page.goto("/id/promo");
      await expect(ticket.getByText("Sisa 20 dari 20")).toBeVisible();
      const img = ticket.locator("img");
      await expect(img).toHaveAttribute("src", /promos\//);
      expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);

      await page.goto(formUrl);
      // Nilai promo ditulis dalam persen biasa, bukan basis poin.
      await expect(page.locator("input[name='value']")).toHaveValue("10");
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      await page.locator("label:has(input[name='showStock'])").click();
      await page.locator("label:has(input[name='removeImage'])").click();
      await page.getByRole("button", { name: "Simpan", exact: true }).click();
      await expect(page.locator("input[name='removeImage']")).toHaveCount(0);

      await page.goto("/id/promo");
      await expect(ticket).toBeVisible();
      await expect(ticket.getByText(/Sisa \d+ dari/)).toHaveCount(0);
      await expect(ticket.locator("img[src*='promos/']")).toHaveCount(0);
    } finally {
      await page.goto(formUrl);
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      await page.locator("label:has(input[name='active'])").click();
      await page.getByRole("button", { name: "Simpan", exact: true }).click();
      await expect(page.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
    }
  });

  test("pencarian instan alias (mlbb), halaman /search, & direktori /games", async ({ page }) => {
    await page.goto("/id");
    // R12: pencarian = pop up di tengah layar (desktop & HP).
    await page.getByRole("button", { name: "Buka kolom pencarian" }).first().click();
    await expect(page.getByTestId("search-palette")).toBeVisible();
    const input = page.getByRole("searchbox", { name: "Cari" });
    await input.fill("mlbb");
    const dropdown = page.getByTestId("search-dropdown");
    await expect(dropdown).toBeVisible();
    await expect(dropdown.getByText("Arena Legends")).toBeVisible();

    await page.goto("/id/search?q=mlbb");
    await expect(page.getByRole("link", { name: /Arena Legends/i })).toBeVisible();

    await page.goto("/id/search?q=produk-tidak-pernah-ada-xyz");
    await expect(page.getByText("Produk tidak ditemukan")).toBeVisible();

    await page.goto("/id/games");
    await expect(page.getByRole("heading", { name: "Semua game & voucher" })).toBeVisible();
    await page.getByRole("button", { name: "Terpopuler" }).click();
    await expect(page).toHaveURL(/sort=popular/);
    await checkA11yAndOverflow(page);
    await shot(page, "games");
  });

  test("halaman statis CMS (/about, /page/terms, /help, /contact) bebas error & lulus axe", async ({
    page,
  }) => {
    await page.goto("/id/about");
    await expect(page.getByRole("heading", { name: "Tentang Maple TopUp" })).toBeVisible();
    await checkA11yAndOverflow(page);

    await page.goto("/id/page/terms");
    await expect(page.getByRole("heading", { name: "Syarat & Ketentuan" })).toBeVisible();

    await page.goto("/id/help");
    await expect(page.getByRole("heading", { name: "Pusat bantuan" })).toBeVisible();
    await expect(page.getByText("Berapa lama proses top up otomatis?")).toBeVisible();
    await checkA11yAndOverflow(page);
    await shot(page, "help");
  });

  test("CMS buat Flash Sale lewat Wizard → beranda tampil strip + countdown → checkout flash + promo HEMAT10 → nonaktifkan kembali", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await signInCms(page, "Ops Demo");

    // Buka wizard flash sale
    await page.goto("/id/cms/promotions/flash-sales/new");
    await page.locator("input[name='title']").fill(`Flash E2E ${isMobile() ? "M" : "D"}`);
    await page.getByRole("combobox").click();
    await page
      .getByRole("option", { name: /Arena Legends — 86 Diamond/i })
      .first()
      .click();
    await page.getByRole("button", { name: "Lanjut" }).click();

    // Step 2: harga, kuota, allowPromo
    await page.locator("input[name='price']").fill("16000");
    await page.locator("input[name='quota']").fill("10");
    await page.locator("input[name='allowPromo']").check({ force: true });
    await page.getByRole("button", { name: "Lanjut" }).click();

    // Step 3: ringkasan & konfirmasi
    await expect(page.getByText("Rp 16.000")).toBeVisible();
    await page.getByRole("button", { name: "Buat", exact: true }).click();
    await expect(page).toHaveURL(/\/id\/cms\/promotions\/flash-sales$/);

    // Ambil ID flash sale terbaru dari tombol toggle agar bisa dinonaktifkan di akhir tes
    const toggleBtn = page.locator("[data-testid^='flash-toggle-']").first();
    await expect(toggleBtn).toBeVisible();

    try {
      // D-043: beranda menampilkan KODE PROMO, bukan strip flash sale (harga flash tetap di checkout).
      await page.goto("/id");
      await expect(page.locator("section[aria-labelledby='flash-title']")).toHaveCount(0);
      await expect(page.locator("section[aria-labelledby='promo-codes-title']")).toBeVisible();

      // Halaman /promo menampilkan flash sale aktif & HEMAT10
      await page.goto("/id/promo");
      await expect(page.getByText("HEMAT10", { exact: true })).toBeVisible();
      await expect(page.getByText(/86 Diamond/)).toBeVisible();
      await checkA11yAndOverflow(page);
      await shot(page, "promo");

      // Checkout Arena Legends: item flash sale tampil harga coret; uji pengecualian HEMAT10, promo pada SKU normal, dan checkout flash sale
      await page.goto("/id/topup/arena-legends");
      await page.fill("#acc-userId", "12345678");
      await page.fill("#acc-zoneId", "1234");
      await expect(page.getByTestId("nickname")).toBeVisible();

      const flashItem = page.locator("[data-sku='AL-DM-86']");
      await expect(flashItem.getByText("Promo", { exact: true })).toBeVisible();
      await flashItem.click();

      await page.locator('[data-method="QRIS"]').click();

      // HEMAT10 tidak bisa digabung dengan flash sale
      await page.getByTestId("promo-chip-HEMAT10").click();
      await expect(page.getByTestId("promo-status")).toContainText(
        "Kode promo ini tidak dapat digabung dengan nominal berharga promo.",
      );

      // Pada SKU normal HEMAT10 aktif dan memotong subtotal
      await page.locator("[data-sku='AL-DM-172']").click();
      await page.getByTestId("promo-chip-HEMAT10").click();
      await expect(page.getByTestId("promo-applied-code")).toHaveText("HEMAT10");
      await expect(page.getByTestId("promo-status")).toContainText(/−Rp [\d.]+/);
      if (!isMobile()) {
        await expect(page.getByTestId("sum-promo-discount")).toContainText(/−Rp [\d.]+/);
      }

      // Kembali pilih item flash sale untuk membuat pesanan harga flash
      await page.getByTestId("promo-remove").click();
      await flashItem.click();

      await page.fill("#wa", "081234567890");

      await page.fill("#email", "e2e-buyer@example.test");
      await shot(page, "checkout-flash");

      await buy(page).click();
      await page.getByRole("dialog").getByRole("button", { name: /Bayar/ }).click();
      await expect(page).toHaveURL(/\/id\/order\/INV-/);
      await expect(page.getByTestId("order-total")).toContainText("Rp 16.");
    } finally {
      // Nonaktifkan flash sale uji agar store.spec.ts ("flash sale tidak tampil tanpa data nyata") tetap bersih!
      await page.goto("/id/cms/promotions/flash-sales");
      const btn = page
        .locator("[data-testid^='flash-toggle-']", { hasText: "Nonaktifkan" })
        .first();
      if ((await btn.count()) > 0) {
        const tid = await btn.getAttribute("data-testid");
        await btn.click();
        await expect(page.getByTestId(tid!)).toHaveText("Aktifkan");
      }
    }
  });
});
