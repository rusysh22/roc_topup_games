import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { closeAutoSummary, signUpVerified, uniquePhone } from "./helpers/auth";

/**
 * Batch 04 — checkout untuk pengguna masuk (02 CHK-04/16): kontak dari profil, "ID tersimpan"
 * per game, "Simpan ID ini" tersimpan saat konfirmasi, tautan Top up dari Akun › ID game.
 * Tamu tidak berubah.
 */

test.beforeEach(async ({ page }) => closeAutoSummary(page));

const isMobile = () => test.info().project.name.startsWith("mobile");
const buy = (page: Page) => page.getByTestId(isMobile() ? "mobile-buy" : "buy");

async function setPhone(page: Page, phone: string) {
  await page.goto("/id/account/settings");
  await page.getByRole("button", { name: "Ubah profil" }).click();
  await page.getByRole("dialog").locator("input[name=phone]").fill(phone);
  await page.getByRole("dialog").getByRole("button", { name: "Simpan" }).click();
  // Tampil berpemisah (R8): "081234567890" → "+62 812-3456-7890".
  const local = phone.replace(/\D/g, "").replace(/^0/, "");
  const grouped = [local.slice(0, 3), ...(local.slice(3).match(/.{1,4}/g) ?? [])].join("-");
  await expect(page.getByText(`+62 ${grouped}`)).toBeVisible();
}

test("tamu: tanpa ID tersimpan, tanpa opsi simpan, kontak kosong", async ({ page }) => {
  await page.goto("/id/topup/arena-legends");
  await expect(page.locator("#acc-userId")).toBeVisible();
  await expect(page.locator("#saved-id")).toHaveCount(0);
  await expect(page.getByText("Simpan ID ini ke akun")).toHaveCount(0);
  await expect(page.locator("#wa")).toHaveValue("");
  await expect(page.locator("#email")).toHaveValue("");
});

test("masuk: kontak terisi, Simpan ID ini → tersimpan saat Bayar → terpilih lagi", async ({
  page,
}) => {
  test.slow();
  const { email } = await signUpVerified(page);
  const phone = uniquePhone();
  await setPhone(page, `0${phone}`);

  await page.goto("/id/topup/arena-legends");
  // Isi otomatis pintar (R8): tampil tanpa kode negara, berpemisah strip.
  await expect(page.locator("#wa")).toHaveValue(
    `${phone.slice(0, 3)}-${phone.slice(3, 7)}-${phone.slice(7)}`,
  );
  await expect(page.locator("#email")).toHaveValue(email);
  await expect(page.locator("#saved-id")).toHaveCount(0);

  const userId = String(10_000_000 + Math.floor(Math.random() * 89_999_999));
  await page.fill("#acc-userId", userId);
  await page.fill("#acc-zoneId", "2345");
  await page.getByText("Simpan ID ini ke akun").click();
  await page.locator('[data-sku="AL-DM-172"]').click();
  await page.locator('[data-method="QRIS"]').click();

  const saves: number[] = [];
  page.on("response", (r) => r.url().endsWith("/api/account/game-ids") && saves.push(r.status()));
  await buy(page).click();
  const dialog = page.getByRole("dialog", { name: "Konfirmasi pesanan" });
  await dialog.getByTestId("pay").click();
  await expect(page).toHaveURL(/\/id\/order\/INV-/);
  expect(saves).toEqual([200]);

  // Kembali ke halaman produk: ID muncul di "ID tersimpan" dan terpilih karena isian sama; opsi simpan hilang.
  await page.goto("/id/topup/arena-legends");
  const picker = page.locator("#saved-id");
  await expect(picker).toBeVisible();
  await picker.selectOption({ index: 1 });
  await expect(page.locator("#acc-userId")).toHaveValue(userId);
  await expect(page.locator("#acc-zoneId")).toHaveValue("2345");
  await expect(page.getByText("Simpan ID ini ke akun")).toHaveCount(0);
  await picker.selectOption({ index: 0 });
  await expect(page.locator("#acc-userId")).toHaveValue("");

  // Aksesibilitas checkout pengguna masuk (picker + opsi simpan tampil).
  await page.fill("#acc-userId", "87654321");
  await page.fill("#acc-zoneId", "2345");
  await expect(page.getByText("Simpan ID ini ke akun")).toBeVisible();
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual(
    [],
  );

  // Akun › ID game → Top up membawa ?id= → field langsung terisi.
  await page.goto("/id/account/game-ids");
  await page
    .locator("main")
    .getByRole("link", { name: /Top up/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/id\/topup\/arena-legends\?id=/);
  await expect(page.locator("#acc-userId")).toHaveValue(userId);
});

test("API simpan ID: tanpa sesi 401, origin asing 403", async ({ page, request }) => {
  const anon = await request.post("/api/account/game-ids", {
    data: { game: "arena-legends", account: { userId: "12345678", zoneId: "2345" } },
  });
  expect(anon.status()).toBe(401);

  await signUpVerified(page);
  const cross = await page.request.post("/api/account/game-ids", {
    headers: { origin: "https://evil.example" },
    data: { game: "arena-legends", account: { userId: "12345678", zoneId: "2345" } },
  });
  expect(cross.status()).toBe(403);
  const bad = await page.request.post("/api/account/game-ids", {
    data: { game: "arena-legends", account: { userId: "abc", zoneId: "2345" } },
  });
  expect(bad.status()).toBe(400);
});
