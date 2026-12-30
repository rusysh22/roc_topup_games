import { mkdirSync } from "node:fs";
import path from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { closeAutoSummary, signInCms, signUpVerified } from "./helpers/auth";

/**
 * Batch 09 — Lacak pesanan (/track), Notifikasi multi-kanal & CMS uji kirim,
 * Ulasan & rating produk + Schema.org + moderasi CMS, serta filter riwayat akun.
 */

const SCREENSHOT_DIR = path.resolve("design/screenshots");
mkdirSync(SCREENSHOT_DIR, { recursive: true });

const isMobile = () => test.info().project.name.startsWith("mobile");

async function checkA11yAndOverflow(page: Page) {
  await page.waitForTimeout(400);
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
    path: path.join(SCREENSHOT_DIR, `09-${name}-${suffix}.png`),
    fullPage: false,
  });
}

test.beforeEach(async ({ page }, info) => {
  await closeAutoSummary(page);
  const n = (info.workerIndex * 71 + info.repeatEachIndex * 19 + Date.now()) % 250;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.9.${n}.${(info.retry + 1) * 7}` });
});

test.describe("Batch 09 — Notifikasi, lacak pesanan, ulasan & filter akun", () => {
  test("lacak pesanan (/track), selesaikan order → beri ulasan → moderasi CMS & uji kirim → rating + schema.org", async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    const key = `e2e-b9-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
    const ordRes = await request.post("/api/orders", {
      headers: {
        "idempotency-key": key,
        "x-forwarded-for": `10.19.${Math.floor(Math.random() * 200)}.11`,
      },
      data: {
        game: "arena-legends",
        sku: "AL-DM-172",
        method: "QRIS",
        account: { userId: "12345678", zoneId: "2345" },
        whatsapp: "6281234567890",
        email: "e2e-b9-buyer@example.test",
        locale: "id",
      },
    });
    expect(ordRes.status()).toBe(201);
    const { invoice } = (await ordRes.json()) as { invoice: string };

    // 1. /id/track: salah digit -> galat seragam; benar -> masuk halaman order
    await page.goto("/id/track");
    await checkA11yAndOverflow(page);
    await page.locator("input[name='invoice']").fill(invoice);
    await page.locator("input[name='last4']").fill("0000");
    await page.getByRole("button", { name: "Cari pesanan" }).click();
    await expect(page.locator("form [role='alert']")).toContainText(
      "Pesanan tidak ditemukan atau kombinasi data tidak cocok.",
    );

    await shot(page, "track");

    await page.locator("input[name='last4']").fill("7890");
    await page.getByRole("button", { name: "Cari pesanan" }).click();
    await expect(page).toHaveURL(new RegExp(`/id/order/${invoice}\\?t=`));

    // Rate limit test via API pada IP terisolasi (10/jam -> ke-11 harus 429)
    const rlIp = `10.${100 + Math.floor(Date.now() % 150)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
    for (let i = 0; i < 10; i++) {
      const r = await request.post("/api/track", {
        headers: { "x-forwarded-for": rlIp },
        data: { invoice: "INV-NONEXISTENT", last4: "9999", locale: "id" },
      });
      expect(r.status()).toBe(404);
    }
    const blocked = await request.post("/api/track", {
      headers: { "x-forwarded-for": rlIp },
      data: { invoice: "INV-NONEXISTENT", last4: "9999", locale: "id" },
    });
    expect(blocked.status()).toBe(429);

    // 2. Bayar & tunggu SUCCESS otomatis -> submit "Beri ulasan"
    await page.getByTestId("sandbox-pay").click();
    await expect(page.getByTestId("order-status-title")).toHaveText("Berhasil! Item sudah masuk", {
      timeout: 15_000,
    });

    const commentText = `Pengiriman cepat (${isMobile() ? "M" : "D"}) ${Date.now()}`;
    await page.getByRole("button", { name: "5 bintang" }).click();
    await page.locator("textarea").fill(commentText);
    await page.getByRole("button", { name: "Kirim ulasan" }).click();
    await expect(page.getByText("Ulasanmu terkirim")).toBeVisible();
    await expect(page.getByText(commentText)).toBeVisible();
    await checkA11yAndOverflow(page);

    // 3. CMS Content: Template notifikasi & Uji kirim (Email SENT + WhatsApp NOT_CONFIGURED) + Moderasi ulasan
    await signInCms(page, "Konten Demo");

    await page.goto("/id/cms/content/notifications");
    await expect(page.getByRole("heading", { name: "Template notifikasi" })).toBeVisible();
    await page.getByRole("link", { name: "Pesanan dibuat (Email)" }).click();
    await page.getByRole("button", { name: "Uji kirim" }).click();
    await expect(page.getByTestId("test-send-result")).toContainText("Terkirim");
    await shot(page, "cms-notifications");

    await page.goto("/id/cms/content/notifications");
    await page.getByRole("link", { name: "Pesanan dibuat (WhatsApp)" }).click();
    await page.getByRole("button", { name: "Uji kirim" }).click();
    await expect(page.getByTestId("test-send-result")).toContainText("Belum dikonfigurasi");
    await expect(page.getByTestId("test-send-result")).toContainText("WA_PROVIDER_NOT_CONFIGURED");

    // CMS Ulasan: balas ulasan pembeli
    const officialReply = `Terima kasih telah top up di Maple TopUp (${isMobile() ? "M" : "D"})!`;
    await page.goto("/id/cms/reviews");
    await expect(page.getByRole("heading", { name: "Ulasan pembeli" })).toBeVisible();
    await page.getByRole("link", { name: new RegExp(invoice) }).click();
    await page.getByRole("button", { name: "Edit" }).click();
    await page.locator("textarea[name='reply']").fill(officialReply);
    await page.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByText(officialReply)).toBeVisible();

    // 4. Produk /id/topup/arena-legends: badge rating, schema.org AggregateRating, tab Ulasan
    await page.goto("/id/topup/arena-legends");
    await expect(page.getByTestId("product-rating")).toBeVisible();
    const schemaText = await page.locator('script[type="application/ld+json"]').textContent();
    expect(schemaText).toContain('"AggregateRating"');

    await page.getByRole("tab", { name: /Ulasan/i }).click();
    await expect(page.getByText(commentText)).toBeVisible();
    await expect(page.getByText(officialReply)).toBeVisible();
    await expect(page.getByText("Buyer ••••90").first()).toBeVisible();
    await checkA11yAndOverflow(page);
    await shot(page, "reviews");
  });

  test("akun /account inbox notifikasi in-app + /account/orders filter status & game", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await signUpVerified(page, { name: "Raka Penguji" });

    // Buat order QRIS sambil login, lalu bayar sampai sukses
    await page.goto("/id/topup/arena-legends");
    await page.fill("#acc-userId", "12345678");
    await page.fill("#acc-zoneId", "1234");
    await expect(page.getByTestId("nickname")).toBeVisible();
    await page.locator("[data-sku='AL-DM-86']").click();
    await page.locator('[data-method="QRIS"]').click();
    await page.fill("#wa", "081234567890");
    await page.fill("#email", "e2e-buyer@example.test");
    await page.getByTestId(isMobile() ? "mobile-buy" : "buy").click();
    const dlg = page.getByRole("dialog");
    const agreeBox = dlg.locator("input[type='checkbox']");
    if (await agreeBox.count()) {
      await agreeBox.check();
    }
    await dlg.getByRole("button", { name: /Bayar/ }).click();
    await expect(page).toHaveURL(/\/id\/order\/INV-/);

    await page.getByTestId("sandbox-pay").click();
    await expect(page.getByTestId("order-status-title")).toHaveText("Berhasil! Item sudah masuk", {
      timeout: 15_000,
    });

    // Kembali ke /id/account -> lihat inbox notifikasi in-app & tandai dibaca
    await page.goto("/id/account");
    await expect(page.getByRole("heading", { name: /Notifikasi/i })).toBeVisible();
    await expect(
      page.getByText(/86 Diamond.*AyuZen53|sudah masuk|sudah dikirim/i).first(),
    ).toBeVisible();
    await checkA11yAndOverflow(page);
    await shot(page, "account-notifications");

    const markBtn = page.getByRole("button", { name: "Tandai semua dibaca" });
    if (await markBtn.isVisible()) {
      await markBtn.click();
      await expect(markBtn).toHaveCount(0);
    }

    // Cek filter riwayat pesanan /id/account/orders
    await page.goto("/id/account/orders");
    await expect(page.getByTestId("account-stats")).toBeVisible();
    await page.getByTestId("stat-toppedUp").click();
    await expect(page).toHaveURL(/account\/balance\?type=TOPUP/);
    await expect(page.getByRole("button", { name: "Isi saldo", pressed: true })).toBeVisible();
    await page.goto("/id/account");
    await page.getByTestId("stat-saved").click();
    await expect(page).toHaveURL(/status=success&saved=1/);
    await expect(page.getByTestId("orders-tab-success")).toHaveAttribute("aria-current", "page");
    await page.goto("/id/account/orders");
    await page.getByTestId("stat-completed").click();
    await expect(page).toHaveURL(/status=success/);
    await page.goto("/id/account/orders");
    await page.getByTestId("orders-tab-success").click();
    await expect(page).toHaveURL(/status=success/);
    await page.locator("select[name='game']").selectOption("arena-legends");
    await page.getByRole("button", { name: "Terapkan" }).click();
    await expect(page).toHaveURL(/status=success/);
    await expect(page.getByRole("link", { name: /Arena Legends/i }).first()).toBeVisible();

    await page.getByTestId("orders-tab-failed").click();
    await expect(page.getByTestId("orders-tab-failed")).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("Belum ada pesanan")).toBeVisible();
    await checkA11yAndOverflow(page);
  });
});
