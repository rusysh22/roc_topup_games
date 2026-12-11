import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright — 11_TEST_AND_ACCEPTANCE §1 (E2E, visual, aksesibilitas, motion).
 * Batch 00 hanya smoke: `/` redirect, `/id`, `/en`, `/api/health`.
 * Visual & reducedMotion penuh menyusul di Batch 01 setelah beranda nyata ada.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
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
