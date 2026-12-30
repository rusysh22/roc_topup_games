import { expect, test } from "@playwright/test";

/**
 * Smoke — 12_BATCH_PROMPTS §BATCH 00 AC (diperbarui Batch 01 untuk beranda nyata):
 * app jalan, switch id/en, tanpa rahasia di /api/health, tanpa overflow horizontal.
 */

test("GET /api/health mengembalikan status ok tanpa rahasia", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);

  const body = await res.json();
  expect(body).toEqual({ status: "ok" });

  const raw = JSON.stringify(body).toLowerCase();
  for (const leak of ["database", "url", "secret", "password", "token", "postgres", "version"]) {
    expect(raw).not.toContain(leak);
  }
});

test("/ dialihkan ke locale (default id)", async ({ request }) => {
  const res = await request.get("/", { maxRedirects: 0 });
  expect([307, 308]).toContain(res.status());
  expect(res.headers()["location"]).toMatch(/\/id\/?$/);
});

test("/ dengan Accept-Language en dialihkan ke /en", async ({ request }) => {
  const res = await request.get("/", {
    maxRedirects: 0,
    headers: { "accept-language": "en-US,en;q=0.9" },
  });
  expect([307, 308]).toContain(res.status());
  expect(res.headers()["location"]).toMatch(/\/en\/?$/);
});

test("cookie rd_locale menang atas Accept-Language", async ({ request }) => {
  const res = await request.get("/", {
    maxRedirects: 0,
    headers: { "accept-language": "en-US,en;q=0.9", cookie: "rd_locale=id" },
  });
  expect(res.headers()["location"]).toMatch(/\/id\/?$/);
});

test("/id merender teks Indonesia dari kamus", async ({ page }) => {
  await page.goto("/id");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Maple TopUp/);
  await expect(page.getByRole("heading", { name: "Terlaris bulan ini" })).toBeVisible();
});

test("/en merender teks Inggris dari kamus", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Best sellers this month" })).toBeVisible();
});

test("pindah bahasa mempertahankan halaman & query (I18N-02)", async ({ page }) => {
  await page.goto("/id?ref=smoke");
  // Mobile: pemilih bahasa ada di menu hamburger.
  if ((page.viewportSize()?.width ?? 1440) <= 600) {
    await page.getByRole("button", { name: "Buka menu" }).click();
    await page.getByRole("button", { name: /switch to english/i }).click();
  } else {
    // Desktop: satu tombol bahasa aktif → menu (hover/klik), pilih English.
    await page.getByTestId("language-menu").getByRole("button").click();
    await page.getByRole("menuitemradio", { name: "Inggris" }).click();
  }

  await expect(page).toHaveURL(/\/en\?ref=smoke$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Best sellers this month" })).toBeVisible();
});

test("tidak ada overflow horizontal di 390px", async ({ page }) => {
  await page.goto("/id");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "overflow horizontal > 0").toBeLessThanOrEqual(0);
});

test.describe("tema (D-039)", () => {
  test.describe("sistem gelap", () => {
    test.use({ colorScheme: "dark" });
    test("latar halaman memakai token --void gelap", async ({ page }) => {
      await page.goto("/id");
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      // #000000 → rgb(0, 0, 0)
      expect(bg).toBe("rgb(0, 0, 0)");
    });
  });

  test.describe("sistem terang", () => {
    test.use({ colorScheme: "light" });
    test("mengikuti sistem → terang; pilihan Gelap disimpan & bertahan", async ({ page }) => {
      await page.goto("/id");
      const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      // #f6f5fa → rgb(246, 245, 250)
      expect(await bg()).toBe("rgb(246, 245, 250)");
      const isMobile = (page.viewportSize()?.width ?? 1440) <= 600;
      if (isMobile) {
        await page.getByRole("button", { name: "Buka menu" }).click();
        await page.getByRole("button", { name: "Gelap" }).first().click();
      } else {
        await page.getByTestId("theme-menu").getByRole("button").click();
        await page.getByRole("menuitemradio", { name: "Gelap" }).click();
      }
      expect(await bg()).toBe("rgb(0, 0, 0)");
      await page.reload();
      expect(await bg()).toBe("rgb(0, 0, 0)");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    });
  });
});

test("menu tema: hover mengintip, klik pertama mengunci, klik kedua menutup", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) <= 600, "menu ringkas hanya di desktop");
  await page.goto("/id");
  const theme = page.getByTestId("theme-menu");
  const button = theme.getByRole("button").first();
  const menu = theme.getByRole("menu");

  await button.hover();
  await expect(menu).toBeVisible();
  await page.mouse.move(400, 600);
  await expect(menu).toBeHidden();

  // Klik saat menu sudah muncul karena hover: tetap terbuka, juga setelah kursor pergi.
  await button.hover();
  await expect(menu).toBeVisible();
  await button.click();
  await page.mouse.move(400, 600);
  await page.waitForTimeout(400);
  await expect(menu).toBeVisible();

  // Membuka menu bahasa menutup menu tema.
  await page.getByTestId("language-menu").getByRole("button").first().hover();
  await expect(menu).toBeHidden();

  await button.click();
  await expect(menu).toBeVisible();
  await button.click();
  await expect(menu).toBeHidden();
});

test("halaman tidak dikenal memberi 404", async ({ page }) => {
  const res = await page.goto("/id/halaman-tidak-ada");
  expect(res?.status()).toBe(404);
});

test("metadata judul mengikuti bahasa", async ({ page }) => {
  await page.goto("/id");
  await expect(page).toHaveTitle(/Top up game cepat/);
  await page.goto("/en");
  await expect(page).toHaveTitle(/Fast, automated game top-ups/);
});

test("locale tidak dikenal (/fr) tidak pernah merender kamus", async ({ page }) => {
  // /fr bukan locale → proxy mengalihkan ke /{id|en}/fr (sesuai Accept-Language) → 404.
  const res = await page.goto("/fr");
  expect(res?.status()).toBe(404);
  await expect(page).toHaveURL(/\/(id|en)\/fr$/);
});
