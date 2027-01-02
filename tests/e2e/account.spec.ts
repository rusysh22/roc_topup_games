import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import {
  PASSWORD,
  signInPassword,
  signUpVerified,
  skipSecurityPrompt,
  totp,
  uniquePhone,
} from "./helpers/auth";

/**
 * Batch 04 — akun pengguna dengan sesi Better Auth (menggantikan pratinjau DEMO 01A).
 * Tiap tes membuat akun sendiri (`e2e-…@example.test`, dihapus global-teardown).
 */

const PAGES = [
  "/id/account",
  "/id/account/orders",
  "/id/account/balance",
  "/id/account/points",
  "/id/account/game-ids",
  "/id/account/settings",
] as const;

// IP palsu per tes: rate limit auth (per IP) tidak saling menghabiskan kuota antar worker.
test.beforeEach(async ({ page }, info) => {
  const n = (info.workerIndex * 89 + Date.now()) % 250;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.4.${n}.${(info.retry + 1) * 3}` });
});

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

async function addArenaId(page: Page, userId: string, label: string) {
  await page.getByRole("button", { name: "Tambah ID" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Game").selectOption({ label: "Arena Legends" });
  await dialog.locator("input[name=f_userId]").fill(userId);
  await dialog.locator("input[name=f_zoneId]").fill("2345");
  await dialog.locator("input[name=label]").fill(label);
  await dialog.getByRole("button", { name: "Simpan ID" }).click();
  await expect(page.getByText("ID tersimpan").first()).toBeVisible();
}

test.describe("akun: akses", () => {
  test("tanpa sesi → halaman masuk dengan next, lalu kembali ke halaman semula", async ({
    page,
  }) => {
    const { email } = await signUpVerified(page);
    await page.context().clearCookies();
    await page.goto("/id/account/game-ids");
    await expect(page).toHaveURL(/\/id\/auth\/sign-in\?next=%2Fid%2Faccount%2Fgame-ids/);
    await page.locator("input[name=login]").fill(email);
    await page.locator("input[name=password]").fill(PASSWORD);
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await skipSecurityPrompt(page);
    await expect(page).toHaveURL(/\/id\/account\/game-ids$/);
  });
});

test.describe("akun: data asli", () => {
  // Daftar + OTP + masuk ulang di dev server satu koneksi DB bisa > 30 dtk.
  test.slow();

  test("ringkasan: nama asli, saldo & poin 0 jujur, tanpa label demo", async ({ page }) => {
    await signUpVerified(page, { name: "Sinta Uji" });
    await page.goto("/id/account");
    await expect(page.getByRole("heading", { level: 1, name: "Halo, Sinta" })).toBeVisible();
    await expect(page.getByText("Rp 0").first()).toBeVisible();
    await expect(page.getByText("Belum ada pesanan").first()).toBeVisible();
    await expect(page.getByText("Pratinjau dengan data contoh")).toHaveCount(0);
  });

  test("ID game: tambah, ubah label, hapus + urungkan; tidak terlihat pengguna lain", async ({
    page,
    browser,
  }) => {
    await signUpVerified(page);
    await page.goto("/id/account/game-ids");
    await expect(page.getByText("0 dari 20 terpakai")).toBeVisible();
    await addArenaId(page, "11223344", "Akun utama");
    await expect(page.getByText("1 dari 20 terpakai")).toBeVisible();
    await expect(page.getByText("11223344")).toBeVisible();

    // Duplikat tidak menggandakan.
    await addArenaId(page, "11223344", "Lagi").catch(() => {});
    await expect(page.getByText("1 dari 20 terpakai")).toBeVisible();

    await page.getByRole("button", { name: "Ubah label Akun utama" }).click();
    await page.getByRole("dialog").locator("input[name=label]").fill("Akun smurf");
    await page.getByRole("dialog").getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByText("Akun smurf").first()).toBeVisible();

    await page.getByRole("button", { name: "Hapus Akun smurf" }).click();
    await expect(page.getByText("0 dari 20 terpakai")).toBeVisible();
    await page.getByRole("button", { name: "Urungkan" }).click();
    await expect(page.getByText("1 dari 20 terpakai")).toBeVisible();

    // Isolasi: pengguna kedua di konteks terpisah tidak melihat ID ini.
    const other = await browser.newContext();
    const page2 = await other.newPage();
    await signUpVerified(page2);
    await page2.goto("/id/account/game-ids");
    await expect(page2.getByText("0 dari 20 terpakai")).toBeVisible();
    await expect(page2.getByText("11223344")).toHaveCount(0);
    await other.close();
  });

  test("pengaturan: profil WhatsApp, ganti password (salah ditolak, benar tetap masuk)", async ({
    page,
  }) => {
    const { email } = await signUpVerified(page);
    await page.goto("/id/account/settings");
    await page.getByRole("button", { name: "Ubah profil" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("input[name=phone]").fill("12");
    await dialog.getByRole("button", { name: "Simpan" }).click();
    await expect(dialog.getByText("Masukkan nomor WhatsApp Indonesia yang valid.")).toBeVisible();
    // Nomor wajib unik per akun: pakai nomor acak, bukan nomor tetap.
    const phone = uniquePhone();
    await dialog.locator("input[name=phone]").fill(`0${phone}`);
    await dialog.getByRole("button", { name: "Simpan" }).click();
    await expect(
      page.getByText(`+62 ${phone.slice(0, 3)}-${phone.slice(3, 7)}-${phone.slice(7)}`),
    ).toBeVisible();

    await page.getByRole("button", { name: "Ganti password" }).click();
    const pw = page.getByRole("dialog");
    await pw.locator("input[name=current]").fill("bukan-password");
    await pw.locator("input[name=next]").fill("Password-Baru-1");
    await pw.locator("input[name=confirm]").fill("Password-Baru-1");
    await pw.getByRole("button", { name: "Simpan password" }).click();
    await expect(pw.getByText("Password saat ini salah.")).toBeVisible();
    // Benar: token sesi diganti, tetap di halaman pengaturan (tidak terlempar ke halaman masuk).
    // Form React 19 di-reset setelah aksi: isi ulang semua kolom.
    await pw.locator("input[name=current]").fill(PASSWORD);
    await pw.locator("input[name=next]").fill("Password-Baru-1");
    await pw.locator("input[name=confirm]").fill("Password-Baru-1");
    await pw.getByRole("button", { name: "Simpan password" }).click();
    await expect(
      page.getByText("Password diganti. Perangkat lain sudah dikeluarkan."),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/id\/account\/settings$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.context().clearCookies();
    await signInPassword(page, email, "Password-Baru-1");
    await skipSecurityPrompt(page);
    await expect(page).toHaveURL(/\/id\/account$/);
    await expect(page.getByRole("heading", { level: 1, name: /^Halo, / })).toBeVisible();
  });

  test("2FA TOTP: aktifkan dengan QR/kunci asli, masuk ulang butuh kode", async ({ page }) => {
    const { email } = await signUpVerified(page);
    await page.goto("/id/account/settings");
    await page.getByRole("button", { name: "Aktifkan" }).click();
    await page.getByRole("dialog").locator("input[name=password]").fill(PASSWORD);
    await page.getByRole("dialog").getByRole("button", { name: "Lanjut" }).click();
    const setup = page.getByRole("dialog");
    await expect(
      setup.getByRole("img", { name: "Kode QR untuk aplikasi autentikator" }),
    ).toBeVisible();
    const secret = (await setup.locator(".t-mono").first().innerText()).trim();
    await setup.locator("input[name=code]").fill("000000");
    await setup.getByRole("button", { name: "Verifikasi & aktifkan" }).click();
    await expect(setup.getByText("Kode tidak cocok")).toBeVisible();
    // React mengosongkan form setelah server action; tunggu supaya kode baru tidak ikut terhapus.
    await expect(setup.locator("input[name=code]")).toHaveValue("");
    await setup.locator("input[name=code]").fill(totp(secret));
    await setup.getByRole("button", { name: "Verifikasi & aktifkan" }).click();
    await expect(page.getByRole("heading", { name: "Simpan kode cadangan" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(
      page
        .getByRole("listitem")
        .filter({ hasText: "Verifikasi 2 langkah" })
        .getByText("Aktif", { exact: true }),
    ).toBeVisible();

    await page.context().clearCookies();
    await signInPassword(page, email);
    await expect(page).toHaveURL(/\/id\/auth\/two-factor/);
    await page.locator("input[name=code]").fill(totp(secret));
    await page.getByRole("button", { name: "Verifikasi" }).click();
    await expect(page).toHaveURL(/\/id\/account$/);
  });

  test("sesi: perangkat lain tampil dan bisa dikeluarkan", async ({ page, browser }) => {
    const { email } = await signUpVerified(page);
    const other = await browser.newContext();
    const page2 = await other.newPage();
    await signInPassword(page2, email);
    await skipSecurityPrompt(page2);
    await expect(page2).toHaveURL(/\/id\/account$/);

    await page.goto("/id/account/settings");
    await expect(page.getByRole("button", { name: "Keluarkan", exact: true })).toHaveCount(1);
    await page.getByRole("button", { name: "Keluarkan", exact: true }).click();
    await expect(page.getByText("Tidak ada perangkat lain yang masuk.")).toBeVisible();

    await page2.goto("/id/account");
    await expect(page2).toHaveURL(/\/auth\/sign-in/);
    await other.close();
  });
});

test.describe("akun: tata letak & aksesibilitas", () => {
  test("semua halaman: tanpa overflow horizontal dan tanpa pelanggaran axe serius", async ({
    page,
  }) => {
    test.setTimeout(120_000); // banyak halaman diperiksa berurutan dalam satu tes
    await signUpVerified(page);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await horizontalOverflow(page), path).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const serious = axe.violations.filter((v) =>
        ["serious", "critical"].includes(v.impact ?? ""),
      );
      expect(serious.map((v) => `${path}: ${v.id}`)).toEqual([]);
    }
  });
});
