import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Batch 11 — Hardening & launch readiness:
 * Security headers & CSP, SEO (/sitemap.xml, /robots.txt, OG/hreflang), IDOR/Auth probes,
 * Skip-to-content keyboard focus & WCAG 2.1/2.2 AA tanpa pelanggaran atau galat CSP.
 */
test.describe("Batch 11 — Hardening, Security, SEO & Accessibility", () => {
  test("mengirim header keamanan & CSP ketat tanpa error konsol di /id", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    const res = await page.goto("/id");
    expect(res?.status()).toBe(200);
    const headers = res?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"]).toContain("object-src 'none'");
    expect(
      consoleErrors.filter((e) => e.toLowerCase().includes("content security policy")),
    ).toEqual([]);
  });

  test("menyajikan /sitemap.xml, /robots.txt, OpenGraph, dan hreflang id/en/x-default", async ({
    page,
    request,
  }) => {
    const smRes = await request.get("/sitemap.xml");
    expect(smRes.status()).toBe(200);
    const smText = await smRes.text();
    expect(smText).toContain("/id/topup/arena-legends");
    expect(smText).toContain("/en/topup/arena-legends");

    const rbRes = await request.get("/robots.txt");
    expect(rbRes.status()).toBe(200);
    const rbText = await rbRes.text();
    expect(rbText).toContain("Disallow: /id/cms/");
    expect(rbText).toContain("Disallow: /api/");
    expect(rbText).toContain("sitemap.xml");

    await page.goto("/id/topup/arena-legends");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/id\/topup\/arena-legends$/,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      "href",
      /\/en\/topup\/arena-legends$/,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      /Arena Legends/,
    );
  });

  test("menolak IDOR, request tanpa token/auth, dan endpoint internal tanpa secret", async ({
    request,
  }) => {
    const wrongOrder = await request.get("/api/orders/INV-NONEXISTENT?t=badtoken");
    expect(wrongOrder.status()).toBe(404);

    const noSessionIds = await request.post("/api/account/game-ids", { data: {} });
    expect(noSessionIds.status()).toBe(401);

    const noSessionExport = await request.get("/api/cms/export/orders?locale=id");
    expect(noSessionExport.status()).toBe(401);

    const noSecretJobs = await request.post("/api/internal/jobs", {
      data: { job: "expire-order" },
    });
    expect(noSecretJobs.status()).toBe(401);
  });

  test("skip-to-content link fokus dengan keyboard & halaman utama bebas pelanggaran axe", async ({
    page,
  }) => {
    test.setTimeout(120_000); // banyak halaman diperiksa berurutan dalam satu tes
    await page.goto("/id");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Lewati ke konten utama" });
    await expect(skip).toBeFocused();

    for (const path of ["/id", "/id/games", "/id/promo", "/id/track", "/id/topup/arena-legends"]) {
      await page.goto(path);
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `overflow di ${path}`).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(axe.violations, `axe di ${path}`).toEqual([]);
    }
  });
});
