import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import {
  isolateIp,
  PASSWORD,
  readOtp,
  signInPassword,
  skipSecurityPrompt,
  signUpVerified,
  uniqueEmail,
  uniquePhone,
} from "./helpers/auth";

/**
 * Batch 04 — auth toko (02 ACC-01, §6.10): daftar → OTP email (salah/benar) → menu profil →
 * keluar → masuk password / kode email; error jelas dan tanpa enumerasi email.
 * Email dibaca dari kotak surat dev (`apps/web/.data/mail`).
 */

const isMobile = () => test.info().project.name.startsWith("mobile");

async function axe(page: Page, scope = "html"): Promise<string[]> {
  const result = await new AxeBuilder({ page })
    .include(scope)
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return result.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
  );
}

test("daftar: validasi, OTP salah ditolak, OTP benar → masuk + menu profil → keluar", async ({
  page,
}) => {
  await isolateIp(page);
  await page.goto("/id/auth/sign-up");
  await page.locator("form button[type=submit]").click();
  await expect(page.getByText("Nama 2–60 karakter.")).toBeVisible();
  expect(await axe(page)).toEqual([]);

  // Form React 19 di-reset setelah aksi: isi setelah pesan error tampil.
  const email = uniqueEmail("auth");
  const started = Date.now() - 1000;
  await page.locator("input[name=name]").fill("Raka");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=phone]").fill(uniquePhone());
  // D-042: "Buat otomatis" mengisi username yang tersedia dari nama/email.
  await page.getByTestId("username-generate").click();
  await expect(page.getByTestId("username-status")).toHaveText("Username tersedia.");
  const username = await page.locator("input[name=username]").inputValue();
  expect(username).toMatch(/^[a-z0-9._]{3,20}$/);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.locator("input[name=confirm]").fill(PASSWORD);
  await page.locator("input[name=agree]").check();
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(/\/id\/auth\/verify/);

  await page.locator("input[name=otp]").fill("000000");
  await page.locator("form button[type=submit]").first().click();
  await expect(page.getByRole("alert").filter({ hasText: "Kode salah" })).toBeVisible();
  await page.locator("input[name=otp]").fill(await readOtp(email, started));
  await page.locator("form button[type=submit]").first().click();
  await expect(page).toHaveURL(/\/id\/account$/);

  await page.goto("/id");
  const menu = page.getByRole("button", { name: "Menu akun Raka" });
  await expect(menu).toBeVisible();
  await menu.click();
  // Menu ringkas (feedback klien): nama + level, 4 tautan inti, Keluar.
  await expect(page.getByRole("menu")).toContainText("Raka");
  await expect(page.getByRole("menuitem")).toHaveCount(5);
  await page.getByRole("menuitem", { name: "Keluar" }).click();
  await expect(page.getByText("Kamu sudah keluar.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Masuk" })).toBeVisible();

  // D-042: masuk lagi memakai username (verifikasi & notifikasi tetap lewat email).
  await signInPassword(page, `@${username}`);
  await skipSecurityPrompt(page);
  await expect(page).toHaveURL(/\/id\/account$/);
});

test("masuk: password salah → pesan umum; benar → kembali ke ?next", async ({ page }) => {
  const { email } = await signUpVerified(page);
  await page.context().clearCookies();
  await page.goto("/id/auth/sign-in?next=%2Fid%2Faccount%2Fgame-ids");
  await page.locator("input[name=login]").fill(email);
  await page.locator("input[name=password]").fill("bukan-password");
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Email atau password salah" }),
  ).toBeVisible();
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await skipSecurityPrompt(page);
  await expect(page).toHaveURL(/\/id\/account\/game-ids$/);
});

test("saran keamanan: PIN bisa dipasang di tempat, lalu tidak muncul lagi", async ({
  page,
}, info) => {
  const { email } = await signUpVerified(page);
  await page.context().clearCookies();
  await signInPassword(page, email, PASSWORD, "/id/price-list");
  await expect(page).toHaveURL(/\/auth\/secure\?next=/);
  await expect(page.getByRole("heading", { level: 1, name: "Amankan akunmu" })).toBeVisible();
  expect(await axe(page, "main")).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `design/screenshots/13-auth-secure-${info.project.name}.png` });

  await page.getByRole("button", { name: "Buat PIN" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("input[name=password]").fill(PASSWORD);
  await dialog.locator("input[name=pin]").fill("482915");
  await dialog.locator("input[name=confirm]").fill("482915");
  await dialog.locator("button[type=submit]").click();
  await expect(page.getByRole("button", { name: "Ganti PIN" })).toBeVisible();

  await skipSecurityPrompt(page);
  await expect(page).toHaveURL(/\/id\/price-list$/);
  await page.context().clearCookies();
  await signInPassword(page, email);
  await expect(page).toHaveURL(/\/id\/account$/);
});

test("masuk dengan kode email", async ({ page }) => {
  const { email } = await signUpVerified(page);
  await page.context().clearCookies();
  await page.goto("/id/auth/sign-in");
  await page.getByRole("tab", { name: "Kode email" }).click();
  const started = Date.now() - 1000;
  await page.locator("input[name=email]").fill(email);
  await page.locator("form button[type=submit]").click();
  await page.locator("input[name=otp]").fill(await readOtp(email, started));
  await page.locator("form button[type=submit]").click();
  await skipSecurityPrompt(page);
  await expect(page).toHaveURL(/\/id\/account$/);
});

test("?next tidak bisa dipakai untuk redirect ke situs lain", async ({ page }) => {
  const { email } = await signUpVerified(page);
  await page.context().clearCookies();
  await page.goto("/id/auth/sign-in?next=%2F%2Fevil.example%2Fx");
  await page.locator("input[name=login]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await skipSecurityPrompt(page);
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/id\/account$/);
});

test("halaman auth tanpa pelanggaran aksesibilitas & tanpa overflow", async ({ page }) => {
  for (const path of ["/id/auth/sign-in", "/id/auth/forgot", "/en/auth/sign-up"]) {
    await page.goto(path);
    // Salinan kartu berjalan keluar dari urutan Tab begitu JavaScript halaman terpasang.
    await expect(
      page.locator("[data-marquee-copy] :is(a, button):not([tabindex='-1'])"),
    ).toHaveCount(0);
    expect(await axe(page), path).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  if (isMobile()) {
    // Target sentuh tombol utama ≥ 44px (07 §7).
    await page.goto("/id/auth/sign-in");
    const box = await page.getByRole("button", { name: "Masuk", exact: true }).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});
