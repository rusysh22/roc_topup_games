import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { signInCms, type CmsSeedUser } from "./helpers/auth";

/**
 * Batch 02 — CMS shell + CRUD katalog (12 §BATCH 02, 09). Butuh DB ter-seed
 * (`npm run db:seed:dev`): akun CMS demo dengan password + 2FA (Batch 04, login asli).
 * AC: admin membuat game + SKU + harga → langsung tampil di storefront.
 */

async function signIn(page: Page, name: CmsSeedUser) {
  await signInCms(page, name);
}

async function pick(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  // Nama aksesibel opsi = label + petunjuk (mis. "Games games"), jadi cocokkan awalan.
  await page
    .getByRole("option", { name: new RegExp(`^${option}\\b`) })
    .first()
    .click();
}

const unique = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;

test.describe("akses CMS", () => {
  test("tanpa sesi dialihkan ke halaman login", async ({ page }) => {
    await page.goto("/id/cms/catalog/games");
    await expect(page).toHaveURL(/\/id\/cms\/login$/);
    await expect(page.getByRole("heading", { name: "Masuk CMS" })).toBeVisible();
  });

  test("Owner melihat semua modul", async ({ page }) => {
    await signIn(page, "Owner Demo");
    for (const name of ["Katalog", "Promosi", "Pengaturan"]) {
      await expect(
        page.getByRole("main").getByRole("link", { name: new RegExp(name) }),
      ).toBeVisible();
    }
  });

  test("Konten hanya melihat Promosi; katalog ditolak server", async ({ page }) => {
    await signIn(page, "Konten Demo");
    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: /Promosi/ })).toBeVisible();
    await expect(main.getByRole("link", { name: /Katalog/ })).toHaveCount(0);
    await page.goto("/id/cms/catalog/games");
    await expect(page.getByText("Peranmu tidak punya izin untuk tindakan ini.")).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
  });

  test("ekspor CSV butuh sesi & izin", async ({ page }) => {
    const anon = await page.request.get("/api/cms/export/games?locale=id");
    expect(anon.status()).toBe(401);
    await signIn(page, "CS Demo");
    const cs = await page.request.get("/api/cms/export/games?locale=id");
    expect(cs.status()).toBe(403);
  });
});

test.describe("katalog (Owner)", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, "Owner Demo");
  });

  test("buat game + SKU lewat wizard → langsung tampil di toko", async ({ page }) => {
    // Alur panjang (2 simpan + wizard + toko) di dev server satu-koneksi-DB → beri waktu 3×.
    test.slow();
    const id = unique();
    const name = `Uji Game ${id}`;

    await page.goto("/id/cms/catalog/games/new");
    await page.getByLabel("Nama game", { exact: true }).fill(name);
    await page.getByLabel("Slug", { exact: true }).fill(`uji-${id}`);
    await pick(page, "Kategori", "Games");
    await pick(page, "Status", "Aktif");
    await page.getByRole("button", { name: "Simpan" }).click();
    await expect(page).toHaveURL(/\/cms\/catalog\/games\/c[a-z0-9]{20,}$/);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

    // Wizard SKU baru, game sudah terpilih.
    await page.getByRole("link", { name: "SKU baru" }).click();
    await expect(page.getByRole("combobox", { name: "Game" })).toHaveValue(name);
    await page.getByLabel("Nama item", { exact: true }).fill("100 Koin");
    await page.getByLabel("Kode SKU", { exact: true }).fill(`UJI-${id.toUpperCase()}`);
    await page.getByRole("button", { name: "Lanjut" }).click();
    await page.getByLabel("Harga modal", { exact: true }).fill("10000");
    await page.getByRole("button", { name: "Lanjut" }).click();
    // Markup default Common 6% → 10.600 (dibulatkan ke 100).
    await expect(page.getByRole("cell", { name: "Rp 10.600" })).toBeVisible();
    await page.getByRole("button", { name: "Lanjut" }).click();
    await expect(page.getByRole("heading", { name: "Ringkasan" })).toBeVisible();
    await page.getByRole("button", { name: "Buat" }).click();
    await expect(page).toHaveURL(/\/cms\/catalog\/skus\/c[a-z0-9]{20,}$/);

    await page.goto("/id");
    await expect(page.locator("#cat-panel").getByText(name)).toBeVisible();
  });

  test("guard rugi menolak harga manual di bawah modal", async ({ page }) => {
    await page.goto("/id/cms/catalog/skus?q=AL-DM-86");
    await page.getByRole("link", { name: /Buka AL-DM-86/ }).click();
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("tab", { name: "Harga" }).click();
    await pick(page, "Mode harga", "Manual");
    await page.getByLabel("Harga jual COMMON", { exact: true }).fill("1000");
    await page.getByLabel("Harga jual RESELLER", { exact: true }).fill("1000");
    await page.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByText("Periksa kembali isian yang ditandai.")).toBeVisible();
    await expect(page.getByText("Harga di bawah modal. Toko akan rugi.").first()).toBeVisible();
  });

  test("gambar per nominal: unggah di form SKU, tampil di toko, lalu dihapus (D-069)", async ({
    page,
  }, info) => {
    const code = info.project.name.startsWith("mobile") ? "AL-DM-706" : "AL-DM-257";
    await page.goto(`/id/cms/catalog/skus?q=${code}`);
    await page.getByRole("link", { name: new RegExp(`Buka ${code}`) }).click();
    await page.getByRole("button", { name: "Edit" }).click();
    await page.locator("input[name=iconImage]").setInputFiles("tests/e2e/fixtures/promo.png");
    await expect(page.getByTestId("icon-preview").locator("img")).toHaveAttribute("src", /^blob:/);
    await page.locator("input[name=iconRemoveBg]").uncheck();
    await page.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByTestId("icon-preview").locator("img")).toHaveAttribute("src", /icons/);
    const form = page.url();

    await page.goto("/id/topup/arena-legends");
    await expect(page.locator(`[data-sku="${code}"] img`)).toHaveAttribute("src", /icons/);

    await page.goto(form);
    await page.getByRole("button", { name: "Edit" }).click();
    await page.locator("input[name=iconImageRemove]").check();
    await page.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByTestId("icon-preview").locator("img")).not.toHaveAttribute(
      "src",
      /icons/,
    );
  });

  test("daftar: cari, facet di URL, ekspor CSV", async ({ page }) => {
    await page.goto("/id/cms/catalog/games");
    await page.getByRole("searchbox", { name: "Cari di daftar" }).fill("arena");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/q=arena/);
    await expect(page.getByRole("link", { name: "Buka Arena Legends" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Buka Sky Raiders" })).toHaveCount(0);

    const csv = await page.request.get("/api/cms/export/games?locale=id&q=arena");
    expect(csv.status()).toBe(200);
    expect(csv.headers()["content-type"]).toContain("text/csv");
    const body = await csv.text();
    expect(body).toContain("Nama game");
    expect(body).toContain("Arena Legends");
  });

  test("perubahan tercatat di riwayat (audit)", async ({ page }) => {
    await page.goto("/id/cms/catalog/categories?q=live");
    await page.getByRole("link", { name: "Buka Live Streaming" }).click();
    await page.getByRole("button", { name: "Edit" }).click();
    const order = page.getByLabel("Urutan", { exact: true });
    await order.fill(String(40 + Math.floor(Math.random() * 50)));
    await page.getByRole("button", { name: "Simpan" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Perubahan tersimpan." }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit" })).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Diubah: Urutan/).first()).toBeVisible();
  });

  test("palet perintah Ctrl K membuka menu", async ({ page }) => {
    await page.goto("/id/cms", { waitUntil: "networkidle" });
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Cari menu…" }).fill("banner");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/cms\/promotions\/banners$/);
    await expect(page.getByRole("heading", { level: 1, name: "Banner" })).toBeVisible();
  });

  for (const path of [
    "/id/cms",
    "/id/cms/catalog/skus",
    "/id/cms/catalog/games/new",
    "/en/cms/promotions/banners",
  ]) {
    test(`axe tanpa pelanggaran di ${path}`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" });
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(
        result.violations.map(
          (v) =>
            `${v.id}: ${v.nodes
              .map((n) => n.target.join(" "))
              .slice(0, 3)
              .join(" | ")}`,
        ),
      ).toEqual([]);
    });
  }

  test("tanpa overflow horizontal di daftar SKU", async ({ page }) => {
    await page.goto("/id/cms/catalog/skus", { waitUntil: "networkidle" });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
