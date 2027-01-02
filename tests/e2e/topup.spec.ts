import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Batch 03 — halaman produk & checkout (02 §6.3, 08 C1–C17). Desktop-1440 + mobile-390.
 * Data dari `npm run db:seed:dev` (DEMO). Cek ID memakai adapter SANDBOX_FAKE:
 * ID diawali "000" → tidak ditemukan. Belum ada order: Bayar → 501 NOT_IMPLEMENTED.
 *
 * Harga DEMO arena-legends "172 Diamond": modal 43.100 + markup 6% → 45.686 → dibulatkan
 * ke 100 = Rp 45.700; QRIS 0,7% = ceil(319,9) = Rp 320 → total Rp 46.020.
 */

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

// Rate limit cek ID 20/menit per IP: tiap tes memakai IP tiruan sendiri agar run berulang
// pada dev server yang sama tidak saling menghabiskan kuota.
test.beforeEach(async ({ page }, info) => {
  const n = (info.workerIndex * 97 + info.repeatEachIndex * 13 + Date.now()) % 250;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.3.${n}.${(info.retry + 1) * 7}` });
});

const isMobile = () => test.info().project.name.startsWith("mobile");

async function fillArenaAccount(page: Page, userId = "12345678") {
  await page.fill("#acc-userId", userId);
  await page.fill("#acc-zoneId", "2345");
}

async function buyButton(page: Page) {
  return page.getByTestId(isMobile() ? "mobile-buy" : "buy");
}

test.describe("halaman produk", () => {
  test("header, 5 langkah, judul halaman, game terkait", async ({ page }) => {
    await page.goto("/id/topup/arena-legends");
    await expect(page).toHaveTitle(/Top up Arena Legends/);
    await expect(page.getByRole("heading", { level: 1, name: "Arena Legends" })).toBeVisible();
    await expect(page.getByText("Otomatis ±1 menit")).toBeVisible();
    for (const name of [
      "Data akun",
      "Pilih nominal",
      "Metode pembayaran",
      "Kode promo",
      "Kontak",
    ]) {
      await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "Top up game lainnya" })).toBeVisible();
    // Jumlah terjual hanya dari pesanan sukses nyata: tidak pernah "0 terjual" (D-073).
    const sold = page.getByTestId("product-sold");
    if (await sold.count())
      await expect(sold).toHaveText(/^([1-9]\d{0,2}|[1-9]\d{0,2}[kM]\+) terjual$/);
  });

  test("slug tidak ada atau game draft → 404", async ({ page }) => {
    expect((await page.goto("/id/topup/tidak-ada"))?.status()).toBe(404);
  });

  test("bahasa Inggris memakai kamus en", async ({ page }) => {
    await page.goto("/en/topup/arena-legends");
    await expect(page.getByRole("heading", { level: 2, name: "Account details" })).toBeVisible();
    await expect(page.getByText("Automatic in ~1 minute")).toBeVisible();
  });

  test("tanpa overflow horizontal", async ({ page }) => {
    await page.goto("/id/topup/arena-legends", { waitUntil: "networkidle" });
    await fillArenaAccount(page);
    await page.locator('[data-sku="AL-DM-2195"]').click();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe("gulir otomatis bertahap (R8)", () => {
  test("pilih nominal → menggulir ke langkah berikutnya tanpa pop up", async ({ page }) => {
    await page.goto("/id/topup/arena-legends");
    await fillArenaAccount(page);
    await page.locator("#step-item [data-sku]").first().click();
    await expect(page.locator("#step-payment")).toBeInViewport({ ratio: 0.5 });
    await expect(page.getByTestId("advance-notice")).toHaveCount(0);
  });
});

test.describe("alur checkout", () => {
  test("cek ID → nominal → metode → kontak → konfirmasi → Bayar membuat order & arahkan ke /order", async ({
    page,
  }) => {
    await page.goto("/id/topup/arena-legends");
    await fillArenaAccount(page);

    // CHK-03: nickname sandbox ditandai jelas, bukan data asli.
    await expect(page.getByTestId("nickname")).toBeVisible();
    await expect(page.getByText("Nickname contoh dari supplier sandbox")).toBeVisible();

    await page.locator('[data-sku="AL-DM-172"]').click();
    await expect(page.locator('[data-sku="AL-DM-172"]')).toHaveAttribute("aria-pressed", "true");

    // CHK-12: total akhir per metode + "Termurah".
    const qris = page.locator('[data-method="QRIS"]');
    await expect(qris).toContainText("Rp 46.020");
    await expect(qris).toContainText("Termurah");
    await qris.click();

    await page.fill("#wa", "0812-3456-7890");

    await page.fill("#email", "e2e-buyer@example.test");
    await page.locator("#wa").blur();

    if (!isMobile()) {
      await expect(page.getByTestId("sum-total").locator(".sr-only")).toHaveText("Rp 46.020");
      await expect(page.getByTestId("sum-account")).toContainText("12345678 (2345)");
      await expect(page.getByTestId("sum-ready")).toBeVisible();
    } else {
      await expect(page.getByTestId("mobile-bar")).toContainText("Rp 46.020");
    }

    const orders: number[] = [];
    page.on("response", (r) => r.url().endsWith("/api/orders") && orders.push(r.status()));

    await (await buyButton(page)).click();
    const dialog = page.getByRole("dialog", { name: "Konfirmasi pesanan" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("+62 812-3456-7890"); // WA dinormalisasi ke 62 (CHK-16), tampil berpemisah
    await dialog.getByTestId("pay").click();

    await expect(page).toHaveURL(/\/id\/order\/INV-[A-Z0-9]+\?t=[0-9a-f]{64}/);
    expect(orders).toEqual([201]);
    await expect(page.getByTestId("order-total")).toContainText("Rp 46.020");
  });

  test("HP: ringkasan terbuka sendiri hanya bila promo & WhatsApp juga terisi", async ({
    page,
  }) => {
    test.skip(!isMobile(), "desktop memakai ringkasan yang selalu terlihat");
    const sheet = page.getByRole("dialog", { name: "Ringkasan pesanan" });
    await page.goto("/id/topup/arena-legends");
    await fillArenaAccount(page);
    await expect(page.getByTestId("nickname")).toBeVisible();
    await page.locator('[data-sku="AL-DM-172"]').click();
    await page.locator('[data-method="QRIS"]').click();
    await page.fill("#email", "e2e-buyer@example.test");
    await page.getByTestId("promo-chip-HEMAT10").click();
    await expect(page.getByTestId("promo-applied-code")).toBeVisible();
    // Langkah wajib lengkap, WhatsApp masih kosong → tidak muncul.
    await page.waitForTimeout(2200);
    await expect(sheet).toBeHidden();

    await page.fill("#wa", "0812-3456-7890");
    await expect(sheet.getByTestId("sum-ready")).toBeVisible();
    // Setelah ditutup tidak muncul lagi, sampai form sempat tidak lengkap.
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await page.waitForTimeout(2000);
    await expect(sheet).toBeHidden();
    await page.fill("#wa", "");
    await page.fill("#wa", "0812-3456-7890");
    await expect(sheet).toBeVisible();
  });

  test("ID tidak ditemukan → pesan peach, langkah 1 belum lengkap", async ({ page }) => {
    await page.goto("/id/topup/arena-legends");
    await fillArenaAccount(page, "00012345");
    await expect(page.getByText("ID tidak ditemukan. Periksa kembali data akun.")).toBeVisible();
    await expect(page.locator("#acc-userId")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#step-account").getByTestId("step-done")).toHaveCount(0);
  });

  test("mengubah ID membatalkan nickname lama", async ({ page }) => {
    await page.goto("/id/topup/arena-legends");
    await fillArenaAccount(page);
    await expect(page.getByTestId("nickname")).toBeVisible();
    await page.fill("#acc-zoneId", "23");
    await expect(page.getByTestId("nickname")).toHaveCount(0);
  });

  test("klik Beli saat belum lengkap → error field + daftar langkah (C13)", async ({ page }) => {
    test.skip(isMobile(), "bar mobile baru muncul setelah nominal dipilih (C14)");
    await page.goto("/id/topup/arena-legends");
    // aria-disabled: tetap bisa diklik pengguna; Playwright butuh force.
    await page.getByTestId("buy").click({ force: true });
    await expect(page.getByText("User ID wajib diisi")).toBeVisible();
    // Email wajib; WhatsApp opsional (feedback klien).
    await expect(page.getByText("Masukkan email yang valid")).toBeVisible();
    const aside = page.getByRole("complementary");
    await expect(aside.getByRole("button", { name: "Data akun" })).toBeVisible();
    await expect(aside.getByRole("button", { name: "Kontak" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("promo: kode tidak dikenal ditolak jujur, kode publik HEMAT10 bisa dipakai", async ({
    page,
  }) => {
    await page.goto("/id/topup/arena-legends");
    await page.locator("[data-sku='AL-DM-86']").click();
    await page.fill("#promo", "hemat2k");
    await page.getByRole("button", { name: "Pakai" }).click();
    await expect(page.getByText("Kode promo tidak ditemukan.")).toBeVisible();

    await page.getByTestId("promo-chip-HEMAT10").click();
    await expect(page.getByTestId("promo-applied-code")).toHaveText("HEMAT10");
    await expect(page.getByTestId("promo-status")).toContainText("HEMAT10");
    if (!isMobile()) {
      await expect(page.getByTestId("sum-promo-discount")).toBeVisible();
    }
  });
});

test.describe("tanpa cek ID & batas metode", () => {
  test("catatan + checkbox konfirmasi wajib, field select, Alfamart di bawah minimum", async ({
    page,
  }) => {
    await page.goto("/id/topup/mythic-quest");
    await expect(
      page.getByText("Pastikan ID benar. Kesalahan ID bukan tanggung jawab kami."),
    ).toBeVisible();
    await page.fill("#acc-userId", "800123456");
    await page.selectOption("#acc-server", "Asia");
    await expect(page.locator("#step-account").getByTestId("step-done")).toHaveCount(0);
    await page.getByText("Saya sudah memastikan data akun benar").click();
    await expect(page.locator("#step-account").getByTestId("step-done")).toBeVisible();

    // Nominal termurah Rp 14.300 + biaya Rp 2.500 < minimum Rp 20.000 (CHK-13).
    await page.locator("#step-item [data-sku]").first().click();
    await page.locator('button[aria-controls="pay-RETAIL"]').click();
    const alfa = page.locator('[data-method="ALFAMART"]');
    await expect(alfa).toBeDisabled();
    await expect(alfa).toContainText("Minimal Rp 20.000");
  });

  test("produk manual: Bayar terkunci sampai setuju S&K (CHK-19)", async ({ page }) => {
    await page.goto("/id/topup/pixel-kingdom");
    await page.fill("#acc-userId", "123456789");
    await page.getByText("Saya sudah memastikan data akun benar").click();
    await page.locator("#step-item [data-sku]").first().click();
    await page.locator('[data-method="QRIS"]').click();
    await page.fill("#wa", "081234567890");
    await page.fill("#email", "e2e-buyer@example.test");
    await (await buyButton(page)).click();
    const pay = page.getByRole("dialog").getByTestId("pay");
    // Feedback klien R5: centang S&K sudah terisi saat dialog dibuka; dilepas → Bayar terkunci.
    const agree = page.getByText("Saya setuju dengan syarat & ketentuan produk ini");
    await expect(pay).toBeEnabled();
    await agree.click();
    await expect(pay).toBeDisabled();
    await agree.click();
    await expect(pay).toBeEnabled();
  });
});

test.describe("API checkout", () => {
  test("POST /api/orders membuat order (201) + idempoten (200) dan menolak body rusak (400)", async ({
    request,
  }) => {
    const key = `e2e-${Date.now()}-0123456789abcdef`;
    const body = {
      game: "arena-legends",
      sku: "AL-DM-172",
      method: "QRIS",
      account: { userId: "12345678", zoneId: "2345" },
      whatsapp: "6281234567890",
      email: "e2e-buyer@example.test",
      locale: "id",
    };
    const ok = await request.post("/api/orders", {
      headers: { "idempotency-key": key, "x-forwarded-for": "10.9.9.1" },
      data: body,
    });
    expect(ok.status()).toBe(201);
    const json1 = (await ok.json()) as { status: string; invoice: string; token: string };
    expect(json1.status).toBe("CREATED");
    expect(json1.invoice).toMatch(/^INV-/);

    const dup = await request.post("/api/orders", {
      headers: { "idempotency-key": key, "x-forwarded-for": "10.9.9.1" },
      data: body,
    });
    expect(dup.status()).toBe(200);
    const json2 = (await dup.json()) as { invoice: string; token: string };
    expect(json2.invoice).toBe(json1.invoice);
    expect(json2.token).toBe(json1.token);

    const bad = await request.post("/api/orders", {
      headers: { "x-forwarded-for": "10.9.9.1" },
      data: { game: "arena-legends" },
    });
    expect(bad.status()).toBe(400);
  });

  test("POST /api/account-check: hanya status + nickname, body rusak → 400", async ({
    request,
  }) => {
    const res = await request.post("/api/account-check", {
      headers: { "x-forwarded-for": "10.9.9.2" },
      data: { game: "arena-legends", account: { userId: "12ab", zoneId: "" } },
    });
    expect(await res.json()).toEqual({
      status: "INVALID",
      errors: { userId: "format", zoneId: "required" },
    });
    const bad = await request.post("/api/account-check", {
      headers: { "x-forwarded-for": "10.9.9.2" },
      data: "bukan json",
    });
    expect(bad.status()).toBe(400);
  });
});

test.describe("reduced motion (08 §1)", () => {
  test.use({ reducedMotion: "reduce" });

  test("checkout tanpa animasi berjalan > 150ms", async ({ page }) => {
    await page.goto("/id/topup/arena-legends", { waitUntil: "networkidle" });
    await fillArenaAccount(page);
    await expect(page.getByTestId("nickname")).toBeVisible();
    await page.locator('[data-sku="AL-DM-172"]').click();
    await page.locator('[data-method="QRIS"]').click();
    const long = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.playState === "running")
        .map((a) => ({
          name: (a as CSSAnimation).animationName ?? "transition",
          duration: a.effect?.getComputedTiming().duration,
        }))
        .filter((a) => typeof a.duration === "number" && a.duration > 150),
    );
    expect(long).toEqual([]);
  });
});

test.describe("aksesibilitas (axe, WCAG 2.1 AA)", () => {
  for (const path of ["/id/topup/arena-legends", "/en/topup/mythic-quest"]) {
    test(`tanpa pelanggaran di ${path} (terisi)`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" });
      await page.locator("#step-item [data-sku]").first().click();
      await page.locator('[data-method="QRIS"]').click();
      await page.waitForTimeout(900); // biarkan sorot baris (C8) selesai sebelum cek kontras
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const summary = result.violations.map(
        (v) =>
          `${v.id}: ${v.nodes
            .map((n) => n.target.join(" "))
            .slice(0, 3)
            .join(" | ")}`,
      );
      expect(summary).toEqual([]);
    });
  }
});

test("HP: isian yang diketik tidak tertutup keyboard, bilah bawah disembunyikan (D-069)", async ({
  page,
}, info) => {
  test.skip(!info.project.name.startsWith("mobile"), "hanya layar sentuh");
  await page.goto("/id/topup/arena-legends", { waitUntil: "networkidle" });
  const input = page.locator("#promo");
  await input.scrollIntoViewIfNeeded();
  await input.focus();
  await page.setViewportSize({ width: 390, height: 420 }); // keyboard naik
  await expect(page.locator("html")).toHaveAttribute("data-keyboard", "open");
  await expect
    .poll(async () => {
      const box = (await input.boundingBox())!;
      return box.y >= 64 && box.y + box.height <= 420;
    })
    .toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("html")).not.toHaveAttribute("data-keyboard", "open");
});
