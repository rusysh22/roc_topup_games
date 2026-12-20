import { expect, test } from "@playwright/test";

import { PASSWORD, signInCms, signUpVerified, totp, uniqueEmail } from "./helpers/auth";

/**
 * Batch 04 — CMS dengan auth asli (09 §5): akun toko biasa ditolak, undangan Owner →
 * daftar → wajib 2FA → CMS sesuai peran; menu Pengguna CMS hanya untuk Owner; guard diri sendiri.
 */

test.describe("akses CMS (auth asli)", () => {
  test("akun toko tanpa undangan ditolak dengan pesan jelas", async ({ page }) => {
    const { email } = await signUpVerified(page);
    await page.goto("/id/cms");
    await expect(page).toHaveURL(/\/id\/cms\/login\?denied=1$/);
    await expect(page.getByRole("alert").filter({ hasText: email })).toContainText(
      "tidak terdaftar sebagai pengguna CMS aktif",
    );
    await page.getByRole("button", { name: "Keluar & ganti akun" }).click();
    await expect(page.getByRole("button", { name: "Masuk", exact: true })).toBeVisible();
  });

  test("non-Owner tidak bisa membuka Pengguna CMS (ditolak server)", async ({ page }) => {
    await signInCms(page, "Ops Demo");
    await expect(page.getByRole("link", { name: "Pengguna CMS" })).toHaveCount(0);
    await page.goto("/id/cms/settings/users");
    await expect(page.getByText("Peranmu tidak punya izin untuk tindakan ini.")).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
  });

  test("Owner tidak bisa mengubah peran atau menonaktifkan dirinya sendiri", async ({ page }) => {
    await signInCms(page, "Owner Demo");
    await page.goto("/id/cms/settings/users");
    await page
      .getByRole("link", { name: /Owner Demo/ })
      .first()
      .click();
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("combobox", { name: "Peran" }).click();
    await page.getByRole("option", { name: /^CS\b/ }).first().click();
    await page.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByText("Kamu tidak bisa mengubah peranmu sendiri.")).toBeVisible();
  });
});

test("undangan Owner → daftar → wajib 2FA → CMS sesuai peran", async ({ browser }) => {
  test.slow();
  const email = uniqueEmail();

  // 1) Owner mengundang email baru sebagai CS.
  const owner = await (await browser.newContext()).newPage();
  await signInCms(owner, "Owner Demo");
  await owner.goto("/id/cms/settings/users/new");
  await owner.getByLabel("Email", { exact: true }).fill(email);
  await owner.getByLabel("Nama", { exact: true }).fill("Uji Tim CS");
  await owner.getByRole("combobox", { name: "Peran" }).click();
  await owner.getByRole("option", { name: /^CS\b/ }).first().click();
  await owner.getByRole("button", { name: "Simpan" }).click();
  await expect(owner).toHaveURL(/\/id\/cms\/settings\/users\/[a-z0-9]+$/);
  await expect(owner.getByText("Menunggu").first()).toBeVisible();
  await owner.context().close();

  // 2) Orang itu daftar dengan email undangan. Sesi dari toko → setup 2FA meminta password sekali.
  const page = await (await browser.newContext()).newPage();
  await signUpVerified(page, { email, name: "Uji Tim CS" });
  await page.goto("/id/cms");
  await expect(page).toHaveURL(/\/id\/cms\/setup-2fa$/);
  await expect(page.getByRole("button", { name: "Tampilkan kode QR" })).toBeVisible();

  // 3) Login lewat CMS → QR & kunci langsung tampil (tanpa klik "Aktifkan", tanpa password lagi).
  await page.getByRole("button", { name: "Keluar & ganti akun" }).click();
  await expect(page).toHaveURL(/\/id\/cms\/login$/);
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/\/id\/cms\/setup-2fa$/, { timeout: 20_000 });
  await expect(
    page.getByRole("img", { name: "Kode QR untuk aplikasi autentikator" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Buka langsung di aplikasi autentikator" }),
  ).toHaveAttribute("href", /^otpauth:\/\/totp\//);
  await page.getByRole("tab", { name: "Masukkan kunci" }).click();
  const secret = (await page.locator(".t-mono").first().innerText()).replace(/\s/g, "");
  await page.locator("input[name=code]").fill(totp(secret));
  await page.getByRole("button", { name: "Verifikasi & aktifkan" }).click();
  await expect(page.getByRole("heading", { name: "Simpan kode cadangan" })).toBeVisible();
  await expect(page.locator("ul.font-mono li")).toHaveCount(10);

  // 4) CMS terbuka, menu sesuai peran CS (tanpa Katalog & Pengaturan).
  await page.getByRole("link", { name: "Masuk ke CMS" }).click();
  await expect(page).toHaveURL(/\/id\/cms$/);
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /Katalog/ })).toHaveCount(0);
  await expect(main.getByRole("link", { name: /Pengaturan/ })).toHaveCount(0);
  await page.context().close();
});
