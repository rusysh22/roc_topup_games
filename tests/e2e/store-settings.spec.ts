import { expect, test } from "@playwright/test";

import { signInCms } from "./helpers/auth";

/** Setelan toko: pilihan tetap menampilkan nilai baru setelah Simpan (bukan nilai lama). */
test("setelan toko: efek & font yang disimpan tetap terpilih", async ({ page }) => {
  // Setelan global: cukup satu proyek supaya dua browser tidak saling menimpa.
  test.skip(test.info().project.name.startsWith("mobile"), "setelan global, cukup di desktop");
  test.slow();
  await signInCms(page, "Owner Demo");
  await page.goto("/id/cms/settings/store");

  const effect = page.locator("input[name=storeEffect]");
  const font = page.locator("input[name=storeFont]:checked");
  const original = { effect: await effect.inputValue(), font: await font.inputValue() };
  const labels: Record<string, RegExp> = {
    none: /^Tanpa efek/,
    neon: /^Neon/,
    christmas: /^Natal/,
    newyear: /^Tahun Baru/,
    ramadan: /^Ramadan/,
    sakura: /^Imlek/,
  };
  const save = async (effectKey: string, fontKey: string) => {
    await page.locator("#st-effect").click();
    await page.getByRole("option", { name: labels[effectKey] }).click();
    await page.locator(`input[name=storeFont][value=${fontKey}]`).check();
    const done = page.waitForResponse((r) => r.request().method() === "POST" && r.ok());
    await page.getByRole("button", { name: "Simpan", exact: true }).click();
    await done;
    await expect(page.locator("html")).toHaveAttribute("data-font", fontKey);
    await expect(effect).toHaveValue(effectKey);
    await expect(font).toHaveValue(fontKey);
  };

  try {
    await save(original.effect === "sakura" ? "neon" : "sakura", "jakarta");
    await save(original.effect === "ramadan" ? "neon" : "ramadan", "lexend");
    await page.reload();
    await expect(font).toHaveValue("lexend");
  } finally {
    await save(original.effect, original.font);
  }
});
