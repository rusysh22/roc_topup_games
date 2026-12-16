import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright — 11_TEST_AND_ACCEPTANCE §1 (E2E, visual, aksesibilitas, motion).
 * Batch 00 hanya smoke: `/` redirect, `/id`, `/en`, `/api/health`.
 * Visual & reducedMotion penuh menyusul di Batch 01 setelah beranda nyata ada.
 */
export default defineConfig({
  testDir: "tests/e2e",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  fullyParallel: true,
  // DB lokal = satu sesi PGlite (D-016): semua query antre di satu koneksi. Default Playwright
  // (setengah jumlah CPU, mis. 9 di mesin 18 core) membuat antrean > 20 dtk sejak Batch 03
  // menambah 32 tes berat → login CMS timeout. 4 worker = stabil. Override: PW_WORKERS.
  workers: Number(process.env.PW_WORKERS) || 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  // E2E berjalan di dev server (kompilasi rute on-demand) + DB lokal satu koneksi (PGlite):
  // simpan formulir CMS bisa > 5 dtk saat 9 worker paralel. 15 dtk = batas tunggu wajar.
  expect: { timeout: 15_000 },
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "desktop-1440",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    // Mobile 390 memakai Chromium juga (bukan WebKit) supaya cukup satu browser
    // terunduh di CI; `isMobile` dipertahankan agar media query & viewport realistis.
    {
      name: "mobile-390",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: "npm run dev -w @rd/web",
    url: "http://127.0.0.1:3000/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
