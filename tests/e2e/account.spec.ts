import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Batch 01A — pratinjau dashboard akun dengan data DEMO (D-015).
 * Berjalan di desktop-1440 dan mobile-390. Butuh dev server atau build dengan
 * `RD_ACCOUNT_PREVIEW=1` (production tanpa flag → 404).
 */

const PAGES = [
  "/id/account",
  "/id/account/orders",
  "/id/account/balance",
  "/id/account/points",
  "/id/account/game-ids",
  "/id/account/settings",
] as const;

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test.describe("dashboard akun (demo)", () => {
  test("ringkasan: label demo, saldo, poin, tier, pesanan terakhir", async ({ page }) => {
    await page.goto("/id/account");
    await expect(page.getByRole("note")).toContainText("Pratinjau dengan data contoh");
    await expect(page.getByRole("heading", { level: 1, name: "Halo, Raka" })).toBeVisible();
    await expect(page.getByText("Rp 228.500").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pesanan terakhir" })).toBeVisible();
    await expect(page.getByText("RD-261211-K7P2QX")).toBeVisible();
  });

  test("menu akun menandai halaman aktif dan berpindah halaman", async ({ page }) => {
    await page.goto("/id/account");
    const nav = page.getByRole("navigation", { name: "Menu akun" });
    await expect(nav.getByRole("link", { name: "Ringkasan" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await nav.getByRole("link", { name: "Pesanan" }).click();
    await expect(page).toHaveURL(/\/id\/account\/orders$/);
    await expect(nav.getByRole("link", { name: "Pesanan" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("filter pesanan per status", async ({ page }) => {
    await page.goto("/id/account/orders");
    const tabs = page.getByRole("tablist", { name: "Filter status" });
    const panel = page.locator("#orders-panel");
    await expect(panel.getByText("7 pesanan")).toBeVisible();
    await tabs.getByRole("tab", { name: "Gagal" }).click();
    await expect(panel.getByText("1 pesanan")).toBeVisible();
    await expect(panel.getByText("Gagal, dana dikembalikan ke saldo")).toBeVisible();
  });

  test("isi saldo: nominal lain di luar batas ditolak, tombol jujur mode demo", async ({
    page,
  }) => {
    await page.goto("/id/account/balance");
    const submit = page.getByRole("button", { name: /^Isi saldo Rp/ });
    await expect(submit).toHaveText("Isi saldo Rp 100.000");
    await page.getByLabel("Nominal lain").fill("5000");
    await expect(page.getByRole("alert").filter({ hasText: "Min Rp 10.000" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Isi saldo", exact: true })).toBeDisabled();
    await page.getByLabel("Nominal lain").fill("75000");
    await page.getByRole("button", { name: "Isi saldo Rp 75.000" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Mode demo" })).toBeVisible();
  });

  test("hapus ID tersimpan lalu urungkan (A3)", async ({ page }) => {
    await page.goto("/id/account/game-ids");
    await expect(page.getByText("5 dari 20 terpakai")).toBeVisible();
    await page.getByRole("button", { name: "Hapus Akun adik" }).click();
    await expect(page.getByText("4 dari 20 terpakai")).toBeVisible();
    await page.getByRole("button", { name: "Urungkan" }).click();
    await expect(page.getByText("5 dari 20 terpakai")).toBeVisible();
    await expect(page.getByText("DimasML")).toBeVisible();
  });

  test("keamanan: aktifkan 2FA dengan kode 6 digit", async ({ page }) => {
    await page.goto("/id/account/settings");
    await page.getByRole("button", { name: "Aktifkan" }).click();
    const dialog = page.getByRole("dialog", { name: "Aktifkan verifikasi 2 langkah" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("img", { name: "Contoh kode QR (demo)" })).toBeVisible();
    await dialog.getByRole("button", { name: "Verifikasi & aktifkan" }).click();
    await expect(dialog.getByText("Masukkan 6 digit angka.")).toBeVisible();
    await dialog.getByLabel("Kode verifikasi").fill("482915");
    await dialog.getByRole("button", { name: "Verifikasi & aktifkan" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Nonaktifkan" })).toBeVisible();
  });

  test("keamanan: PIN transaksi menolak PIN lemah & konfirmasi beda", async ({ page }) => {
    await page.goto("/id/account/settings");
    await page.getByRole("button", { name: "Buat PIN" }).click();
    const dialog = page.getByRole("dialog", { name: "Buat PIN transaksi" });
    await dialog.getByLabel("PIN baru").fill("123456");
    await dialog.getByLabel("Ulangi PIN").fill("123456");
    await dialog.getByRole("button", { name: "Simpan PIN" }).click();
    await expect(dialog.getByText(/terlalu mudah ditebak/)).toBeVisible();
    await dialog.getByLabel("PIN baru").fill("482915");
    await dialog.getByLabel("Ulangi PIN").fill("482916");
    await dialog.getByRole("button", { name: "Simpan PIN" }).click();
    await expect(dialog.getByText("PIN tidak sama.")).toBeVisible();
    await dialog.getByLabel("Ulangi PIN").fill("482915");
    await dialog.getByRole("button", { name: "Simpan PIN" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Ganti PIN" })).toBeVisible();
  });

  test("versi English memakai format IDR", async ({ page }) => {
    await page.goto("/en/account");
    await expect(page.getByRole("heading", { level: 1, name: "Hi, Raka" })).toBeVisible();
    await expect(page.getByText("IDR 228,500").first()).toBeVisible();
  });

  for (const path of PAGES) {
    test(`tanpa overflow horizontal & lolos axe: ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }
});

test.describe("dashboard akun (demo) — reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("hapus ID langsung tanpa menunggu animasi (A3)", async ({ page }) => {
    await page.goto("/id/account/game-ids");
    await page.getByRole("button", { name: "Hapus Main" }).click();
    await expect(page.getByText("4 dari 20 terpakai")).toBeVisible({ timeout: 500 });
  });
});
