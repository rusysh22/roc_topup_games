import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { STORE_FONTS, isStoreFont, toStoreFont } from "../../apps/web/src/lib/store-fonts";

describe("font tampilan (D-067)", () => {
  it("bawaan Inter; nilai asing kembali ke bawaan", () => {
    expect(toStoreFont(undefined)).toBe("inter");
    expect(toStoreFont("comic")).toBe("inter");
    expect(toStoreFont("lexend")).toBe("lexend");
    expect(isStoreFont(1)).toBe(false);
  });

  it("setiap pilihan punya aturan CSS", () => {
    const css = readFileSync(resolve(__dirname, "../../apps/web/src/styles/globals.css"), "utf8");
    for (const f of STORE_FONTS) expect(css).toContain(`[data-font="${f}"]`);
  });
});
