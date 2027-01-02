import { expect, test, type Page } from "@playwright/test";

import { signInCms } from "./helpers/auth";

/** D-072 — sidebar (semua menu, sembunyi/tampil, cari), layar kecil, dan jejak unduhan data. */

const isMobile = () => test.info().project.name.startsWith("mobile");

/** Sidebar: menetap di desktop, laci di HP. */
async function sidebar(page: Page) {
  if (!isMobile()) return page.locator("aside").first();
  const drawer = page.getByRole("dialog", { name: "Menu", exact: true });
  // Setelah muat ulang, klik pertama bisa mendahului hidrasi.
  await expect(async () => {
    if (!(await drawer.isVisible())) await page.getByRole("button", { name: "Buka menu" }).click();
    await expect(drawer).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  return drawer;
}

test("sidebar menampilkan semua menu, bisa dicari dan disembunyikan", async ({ page }) => {
  await signInCms(page, "Owner Demo");
  await page.goto("/id/cms/orders");
  const side = await sidebar(page);
  for (const name of ["Semua pesanan", "Daftar pelanggan", "Produk/SKU", "Log audit"]) {
    await expect(side.getByRole("link", { name })).toHaveCount(1);
  }

  const search = side.getByRole("searchbox", { name: "Cari menu di sidebar" });
  await search.fill("flash");
  await expect(side.getByRole("link", { name: "Flash sale" })).toBeVisible();
  await expect(side.getByRole("link", { name: "Log audit" })).toHaveCount(0);
  await search.fill("tidakada");
  await expect(side.getByText("Menu tidak ditemukan.")).toBeVisible();
  await search.fill("");

  const group = side.getByRole("button", { name: /^Katalog/ });
  await group.click();
  await expect(group).toHaveAttribute("aria-expanded", "false");
  await expect(side.getByRole("link", { name: "Produk/SKU" })).toBeHidden();

  // Pilihan tersimpan setelah halaman dimuat ulang; pencarian tetap menemukan menu yang tertutup.
  await page.reload();
  const again = await sidebar(page);
  await expect(again.getByRole("button", { name: /^Katalog/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await again.getByRole("searchbox", { name: "Cari menu di sidebar" }).fill("produk");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/cms\/catalog\/skus/);
});

test("peran Konten tidak menemukan menu di luar izinnya lewat pencarian", async ({ page }) => {
  await signInCms(page, "Konten Demo");
  await page.goto("/id/cms/promotions/promos");
  const side = await sidebar(page);
  await side.getByRole("searchbox", { name: "Cari menu di sidebar" }).fill("pelanggan");
  await expect(side.getByText("Menu tidak ditemukan.")).toBeVisible();
});

test("daftar, detail, dan form tidak melebar di ukuran layar apa pun", async ({ page }) => {
  test.setTimeout(120_000);
  await signInCms(page, "Owner Demo");
  for (const path of [
    "orders",
    "customers",
    "catalog/skus",
    "catalog/games/new",
    "settings/store",
    "reports",
  ]) {
    await page.goto(`/id/cms/${path}`);
    for (const width of isMobile() ? [320, 390] : [768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, `${path} @${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test("unduhan data pelanggan tercatat di log audit", async ({ page }) => {
  await signInCms(page, "Owner Demo");
  const csv = await page.request.get("/api/cms/export/customers?locale=id&q=zz-tidak-ada");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["cache-control"]).toContain("no-store");
  await page.goto("/id/cms/settings/audit?f_action=export");
  await expect(page.locator("tbody tr").first()).toContainText("Data diunduh");
  await expect(page.locator("tbody tr").first()).toContainText("Owner Demo");
});
