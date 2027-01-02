import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { signInCms } from "./helpers/auth";

/** D-076 & D-077 — analitik web, riwayat serangan, keutuhan data, jejak pesanan. */

test("pemindai celah ditolak dan muncul di riwayat serangan", async ({ page, request }) => {
  const ip = `198.51.100.${1 + Math.floor(Math.random() * 254)}`;
  const mark = `e2e${Date.now().toString(36)}`;
  const res = await request.get(`/${mark}/.env`, { headers: { "x-forwarded-for": ip } });
  expect(res.status()).toBe(404);
  const order = await request.get(`/id/search?q=union+selection`, { maxRedirects: 0 });
  expect(order.status()).toBeLessThan(400);

  await signInCms(page, "Owner Demo");
  await page.goto(`/id/cms/security/events?q=${mark}`);
  const row = page.getByRole("row").filter({ hasText: mark });
  await expect(row).toContainText("Pemindai celah");
  await expect(row).toContainText(ip);
});

test("layar keamanan & analitik: isi tampil, lebar pas, tanpa pelanggaran aksesibilitas", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await signInCms(page, "Owner Demo");
  for (const [path, title] of [
    ["/id/cms/analytics", "Analitik web"],
    ["/id/cms/security", "Ringkasan keamanan"],
    ["/id/cms/security/events", "Riwayat serangan"],
    ["/id/cms/security/integrity", "Keutuhan data"],
    ["/id/cms/security/trail", "Jejak pesanan & pembayaran"],
    ["/en/cms/analytics", "Web analytics"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.map((v) => `${path}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
    if (process.env.SHOT_DIR) {
      const name = `${test.info().project.name}${path.replaceAll("/", "-")}.png`;
      await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}`, fullPage: true });
    }
  }
});

test("periksa keutuhan data dari CMS", async ({ page }) => {
  test.setTimeout(120_000);
  await signInCms(page, "Owner Demo");
  await page.goto("/id/cms/security/integrity");
  const rows = page.getByRole("table", { name: "Riwayat pemeriksaan" }).getByRole("row");
  const before = await rows.count();
  await page.getByTestId("integrity-check").click();
  await expect(async () => expect(await rows.count()).toBeGreaterThan(before)).toPass({
    timeout: 90_000,
  });
});

test("peran tanpa izin tidak bisa membuka keamanan", async ({ page }) => {
  await signInCms(page, "Ops Demo");
  await page.goto("/id/cms/security");
  await expect(page.getByRole("heading", { level: 1, name: "Ringkasan keamanan" })).toHaveCount(0);
  await page.goto("/id/cms/analytics");
  await expect(page.getByRole("heading", { level: 1, name: "Analitik web" })).toBeVisible();
});
