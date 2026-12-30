import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Batch 01 — design system & storefront shell (12 §BATCH 01, 11 §1, 08 §3).
 * Berjalan di desktop-1440 dan mobile-390 (playwright.config.ts).
 */

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

/**
 * Sejak Batch 02 beranda membaca DB. Data dari `npm run db:seed:dev` (DEMO, nama generik).
 * Flash sale (Batch 08) & "Lanjutkan top up" (Batch 04) belum punya data → tidak dirender.
 */
test.describe("beranda", () => {
  test("section beranda dari DB tampil berurutan", async ({ page }) => {
    await page.goto("/id");
    const promo = page.getByRole("region", { name: "Promo", exact: true });
    await expect(promo).toBeVisible();
    await expect(promo.getByRole("heading", { name: /Pass mingguan/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Terlaris bulan ini" })).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Kategori produk" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Fakta Maple TopUp" })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });

  test("flash sale & lanjutkan top up tidak tampil tanpa data nyata", async ({ page }) => {
    await page.goto("/id");
    await expect(page.getByRole("heading", { name: /Flash sale/ })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Lanjutkan top up" })).toHaveCount(0);
  });

  test("game draft tidak tampil di toko", async ({ page }) => {
    await page.goto("/id");
    await expect(page.locator("#cat-panel").getByText("Arena Legends")).toBeVisible();
    await expect(page.getByText("Star Brawl")).toHaveCount(0);
  });

  test("tab kategori: klik & keyboard mengganti grid (H8)", async ({ page }) => {
    await page.goto("/id");
    const tabs = page.getByRole("tablist", { name: "Kategori produk" });
    const panel = page.locator("#cat-panel");

    await tabs.getByRole("tab", { name: "Voucher" }).click();
    await expect(tabs.getByRole("tab", { name: "Voucher" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(panel.getByText("Voucher Game Demo")).toBeVisible();
    await expect(panel.getByText("Arena Legends")).toHaveCount(0);

    await page.keyboard.press("ArrowRight");
    await expect(tabs.getByRole("tab", { name: "Pulsa & Data" })).toBeFocused();
    await expect(panel.getByText("Pulsa Demo")).toBeVisible();
  });

  test("nama game mengikuti bahasa (fallback ke ID bila EN kosong)", async ({ page }) => {
    await page.goto("/en");
    await page.getByRole("tab", { name: "Vouchers" }).click();
    await expect(page.locator("#cat-panel").getByText("Game Voucher Demo")).toBeVisible();
  });

  test("indikator banner memilih slide", async ({ page }) => {
    await page.goto("/id");
    await page.getByRole("button", { name: "Slide 2 dari 3" }).click();
    await expect(page.getByRole("heading", { name: /QRIS/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Slide 2 dari 3" })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  test("header berganti latar setelah scroll > 8px (G1)", async ({ page }) => {
    await page.goto("/id");
    const header = page.locator("header").first();
    const before = await header.evaluate((el) => getComputedStyle(el).backgroundColor);
    await page.mouse.wheel(0, 600);
    await expect
      .poll(() => header.evaluate((el) => getComputedStyle(el).backgroundColor))
      .not.toBe(before);
  });

  test("font terpilih self-host dimuat, tanpa request font ke domain luar", async ({ page }) => {
    const external: string[] = [];
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (!["127.0.0.1", "localhost"].includes(url.hostname)) external.push(url.hostname);
    });
    await page.goto("/id", { waitUntil: "networkidle" });
    expect(await page.evaluate(() => document.fonts.check('16px "Inter Variable"'))).toBe(true);
    const family = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(family).toContain("Inter");
    expect(external).toEqual([]);
  });

  test("tanpa overflow horizontal di beranda", async ({ page }) => {
    await page.goto("/id", { waitUntil: "networkidle" });
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe("reduced motion (08 §1)", () => {
  test.use({ reducedMotion: "reduce" });

  test("tidak ada animasi berjalan > 150ms", async ({ page }) => {
    await page.goto("/id", { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: "Voucher" }).click();
    const long = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.playState === "running")
        .map((a) => {
          const timing = a.effect?.getComputedTiming();
          return {
            name: (a as CSSAnimation).animationName ?? "transition",
            duration: timing?.duration,
          };
        })
        .filter((a) => typeof a.duration === "number" && a.duration > 150),
    );
    expect(long).toEqual([]);
  });
});

for (const scheme of ["dark", "light"] as const) {
  test.describe(`aksesibilitas (axe, WCAG 2.1 AA) — tema ${scheme}`, () => {
    test.use({ colorScheme: scheme });
    for (const path of ["/id", "/en", "/id/dev/ui", "/id/track"]) {
      test(`tanpa pelanggaran di ${path}`, async ({ page }) => {
        await page.goto(path, { waitUntil: "networkidle" });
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
}

test.describe("/dev/ui", () => {
  test("memuat semua komponen tanpa overflow", async ({ page }) => {
    await page.goto("/id/dev/ui", { waitUntil: "networkidle" });
    for (const name of [
      "Button",
      "TextField",
      "SegmentedTabs",
      "Tag",
      "RollingNumber · CountUp · Countdown",
      "CodeBadge",
      "Dialog · Toast",
      "Skeleton · EmptyState",
      "GameCard",
    ]) {
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    }
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });

  test("dialog terbuka, Esc menutup, fokus kembali ke pemicu", async ({ page }) => {
    await page.goto("/id/dev/ui");
    const trigger = page.getByRole("button", { name: "Dialog", exact: true });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Lanjutkan pembayaran?" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("toast tampil dan bisa ditutup", async ({ page }) => {
    await page.goto("/id/dev/ui");
    await page.getByRole("button", { name: "Toast sukses" }).click();
    const toast = page.getByRole("status").filter({ hasText: "Promo dipakai" });
    await expect(toast).toBeVisible();
    await toast.getByRole("button", { name: "Tutup notifikasi" }).click();
    await expect(toast).toHaveCount(0);
  });

  test("RollingNumber menampilkan nilai baru untuk pembaca layar", async ({ page }) => {
    await page.goto("/id/dev/ui");
    await page.getByRole("button", { name: "+23.590" }).click();
    await expect(page.getByText("Rp 45.660", { exact: true })).toBeAttached();
  });
});
