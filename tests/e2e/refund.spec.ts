import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { signInCms } from "./helpers/auth";

/** E2E pengajuan refund (D-068): tamu mengajukan → toko memutuskan → status di halaman pesanan. */

const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test.beforeEach(async ({ page }) => {
  const n = () => 1 + Math.floor(Math.random() * 250);
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.21.${n()}.${n()}` });
});

/** Pesanan tamu yang sudah dibayar dan selesai (atau gagal dengan ID 999003…). */
async function finishedOrder(page: Page, userId: string, title: string) {
  const res = await page.request.post("/api/orders", {
    headers: {
      "idempotency-key": `e2e-refund-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    },
    data: {
      game: "arena-legends",
      sku: "AL-DM-86",
      method: "QRIS",
      account: { userId, zoneId: "2345" },
      whatsapp: "6281234567890",
      email: "e2e-buyer@example.test",
      locale: "id",
    },
  });
  expect(res.status()).toBe(201);
  const { invoice, token } = (await res.json()) as { invoice: string; token: string };
  const url = `/id/order/${invoice}?t=${token}`;
  await page.goto(url, { waitUntil: "networkidle" });
  // Belum dibayar → tidak ada ajakan refund.
  await expect(page.getByTestId("refund-offer")).toHaveCount(0);
  await page.getByTestId("sandbox-pay").click();
  await expect(page.getByTestId("order-status-title")).toHaveText(title, { timeout: 20_000 });
  return { invoice, url };
}

async function submitTransferRefund(page: Page, whatsapp: string) {
  await page.getByTestId("refund-open").click();
  const form = page.getByTestId("refund-form");
  await expect(form).toBeVisible();
  await form.locator("label:has(input[value=NOT_RECEIVED])").click();
  await form.locator("input[name=payoutChannel]").fill("DANA");
  await form.locator("input[name=payoutNumber]").fill("081234567890");
  await form.locator("input[name=payoutName]").fill("Uji Pemain");
  await form.locator("input[name=phone]").fill(whatsapp);
  await page.getByTestId("refund-submit").click();
}

test("tamu mengajukan refund, toko menyetujui lalu mencatat transfer dengan bukti", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(120_000);
  const { invoice, url } = await finishedOrder(page, "12345678", "Berhasil! Item sudah masuk");
  await submitTransferRefund(page, "089999999999");
  // Nomor WhatsApp harus sama dengan pesanan.
  await expect(page.getByTestId("refund-error")).toBeVisible();
  await page.locator("input[name=phone]").fill("081234567890");
  await page.getByTestId("refund-submit").click();
  const card = page.getByTestId("refund-status");
  await expect(card).toHaveAttribute("data-status", "REQUESTED");
  await expect(card).toContainText("••••7890");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  const cms = await (await browser.newContext({ ...info.project.use })).newPage();
  await signInCms(cms, "Owner Demo");
  await cms.goto(`/id/cms/orders/refunds?q=${invoice}`);
  await cms.getByRole("link", { name: invoice }).first().click();
  await expect(cms).toHaveURL(/\/orders\/refunds\/[^/?]+$/);
  await cms.getByTestId("refund-approve-open").click();
  await cms.getByTestId("refund-approve-form").locator("button[type=submit]").click();
  const pay = cms.getByTestId("refund-pay-form");
  await expect(pay).toBeVisible();
  await page.goto(url);
  await expect(card).toHaveAttribute("data-status", "APPROVED");

  await pay
    .locator("input[name=proof]")
    .setInputFiles({ name: "bukti.png", mimeType: "image/png", buffer: PNG_1PX });
  await pay.locator("button[type=submit]").click();
  await expect(pay).toHaveCount(0);
  await cms.context().close();
  await page.goto(url);
  await expect(card).toHaveAttribute("data-status", "REFUNDED");
});

test("toko menolak dengan alasan, pembeli membaca alasannya", async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const { invoice, url } = await finishedOrder(page, "99900301", "Pengiriman gagal");
  await submitTransferRefund(page, "081234567890");
  const card = page.getByTestId("refund-status");
  await expect(card).toHaveAttribute("data-status", "REQUESTED");

  const cms = await (await browser.newContext({ ...info.project.use })).newPage();
  await signInCms(cms, "Owner Demo");
  await cms.goto(`/id/cms/orders/refunds?q=${invoice}`);
  await cms.getByRole("link", { name: invoice }).first().click();
  await cms.getByTestId("refund-reject-open").click();
  await cms.getByTestId("refund-reject-form").locator("textarea").fill("Item sudah diterima.");
  await cms.getByTestId("refund-reject-form").locator("button[type=submit]").click();
  await expect(cms.getByTestId("refund-reject-form")).toHaveCount(0);
  await cms.context().close();
  await page.goto(url);
  await expect(card).toHaveAttribute("data-status", "REJECTED");
  await expect(card).toContainText("Item sudah diterima.");
});
