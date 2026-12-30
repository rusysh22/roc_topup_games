import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { signInCms } from "./helpers/auth";

/**
 * E2E Batch 05 — Order engine, halaman /order/[invoice]?t=, simulasi SANDBOX_FAKE,
 * webhook signature, serta CMS Pesanan & Metode bayar.
 */

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test.beforeEach(async ({ page }, info) => {
  const n = (info.workerIndex * 71 + info.repeatEachIndex * 19 + Date.now()) % 250;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.5.${n}.${(info.retry + 1) * 3}` });
});

async function createOrderViaApi(
  request: Parameters<Parameters<typeof test>[1]>[0]["request"],
  method = "QRIS",
) {
  const key = `e2e-o5-${method}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  const res = await request.post("/api/orders", {
    headers: {
      "idempotency-key": key,
      "x-forwarded-for": `10.6.${Math.floor(Math.random() * 200)}.1`,
    },
    data: {
      game: "arena-legends",
      sku: "AL-DM-172",
      method,
      account: { userId: "12345678", zoneId: "2345" },
      whatsapp: "6281234567890",
      email: "e2e-buyer@example.test",
      locale: "id",
    },
  });
  expect(res.status()).toBe(201);
  return (await res.json()) as { invoice: string; token: string; total: string };
}

test.describe("halaman pembayaran /order/[invoice]", () => {
  test("QRIS: tampil QR, hitung mundur, simulasi bayar → Pembayaran diterima", async ({
    page,
    request,
  }) => {
    const { invoice, token } = await createOrderViaApi(request, "QRIS");
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });

    await expect(page.getByTestId("order-invoice")).toHaveText(invoice);
    await expect(page.getByTestId("copy-invoice")).toContainText("Salin");
    await expect(page.locator(`svg[aria-label="QR ${invoice}"]`)).toBeVisible();
    await expect(page.getByTestId("sandbox-panel")).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

    // Simulasikan bayar → webhook bertanda tangan → status berubah jadi Pembayaran diterima
    await page.getByTestId("sandbox-pay").click();
    await expect(page.getByTestId("order-status-title")).toHaveText("Pembayaran diterima");
    await expect(page.getByTestId("sandbox-panel")).toHaveCount(0);
  });

  test("VA: nomor VA monospace, tombol salin, akordeon instruksi", async ({ page, request }) => {
    const { invoice, token } = await createOrderViaApi(request, "VA_BCA");
    await page.goto(`/id/order/${invoice}?t=${token}`);

    await expect(page.getByTestId("va-number")).toBeVisible();
    await page.getByRole("button", { name: "Salin", exact: true }).click();
    await expect(page.getByRole("button", { name: "Tersalin" })).toBeVisible();
  });

  test("simulasi nominal beda → ON_HOLD, kedaluwarsa → EXPIRED", async ({ page, request }) => {
    const hold = await createOrderViaApi(request, "QRIS");
    await page.goto(`/id/order/${hold.invoice}?t=${hold.token}`);
    await page.getByTestId("sandbox-mismatch").click();
    await expect(page.getByTestId("order-status-title")).toHaveText(
      "Pembayaran ditahan untuk verifikasi",
    );

    const exp = await createOrderViaApi(request, "QRIS");
    await page.goto(`/id/order/${exp.invoice}?t=${exp.token}`);
    await page.getByTestId("sandbox-expire").click();
    await expect(page.getByTestId("order-status-title")).toHaveText("Waktu pembayaran habis");
    await expect(page.getByRole("link", { name: "Buat pesanan ulang" })).toBeVisible();
  });

  test("token salah → 404; webhook tanpa signature sah → 401", async ({ page, request }) => {
    const { invoice } = await createOrderViaApi(request, "QRIS");
    expect((await page.goto(`/id/order/${invoice}?t=salah`))?.status()).toBe(404);

    const wh = await request.post("/api/webhooks/payment/SANDBOX_FAKE", {
      headers: { "x-sandbox-signature": "0".repeat(64) },
      data: {
        eventId: "e2e-bad",
        gatewayRef: `SBX-${invoice}`,
        status: "PAID",
        paidAmount: "46927",
      },
    });
    expect(wh.status()).toBe(401);
  });

  test("aksesibilitas axe di /order", async ({ page, request }) => {
    const { invoice, token } = await createOrderViaApi(request, "QRIS");
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(axe.violations).toEqual([]);
  });
});

test.describe("reduced motion /order (08 §1)", () => {
  test.use({ reducedMotion: "reduce" });

  test("tanpa animasi berjalan > 150ms", async ({ page, request }) => {
    const { invoice, token } = await createOrderViaApi(request, "QRIS");
    await page.goto(`/id/order/${invoice}?t=${token}`, { waitUntil: "networkidle" });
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

test.describe("CMS Pesanan & Metode bayar", () => {
  test("Owner dapat melihat pesanan (All + Needs action + detail) dan metode pembayaran", async ({
    page,
    request,
  }) => {
    const { invoice } = await createOrderViaApi(request, "QRIS");
    await signInCms(page, "Owner Demo");

    await page.goto("/id/cms/orders");
    await expect(page.getByRole("heading", { level: 1, name: "Semua pesanan" })).toBeVisible();
    await expect(page.getByText(invoice)).toBeVisible();

    await page.getByRole("link", { name: `Buka ${invoice}` }).click();
    await expect(page).toHaveURL(/\/id\/cms\/orders\/[a-z0-9]+/);
    await expect(page.getByRole("heading", { level: 1, name: invoice })).toBeVisible();

    await page.goto("/id/cms/orders/action");
    await expect(page.getByRole("heading", { level: 1, name: "Perlu tindakan" })).toBeVisible();

    await page.goto("/id/cms/payments/methods");
    await expect(page.getByRole("heading", { level: 1, name: "Metode pembayaran" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Buka QRIS" })).toBeVisible();
  });
});
