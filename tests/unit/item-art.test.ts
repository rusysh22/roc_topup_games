import { existsSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { iconTheme, isIconPreset } from "../../apps/web/src/lib/item-icons";
import { ITEM_THEMES, itemArtFor, itemThemeFor } from "../../apps/web/src/lib/item-theme";

describe("itemArtFor", () => {
  it("item tanpa jumlah memakai gambar kartu pass", () => {
    expect(itemArtFor(0)).toBe("pass");
    expect(itemArtFor(1, "vp")).toBe("pass");
  });
  it("wadah membesar mengikuti jumlah", () => {
    expect([59, 85, 170, 296, 568, 875, 2010, 4830].map((q) => itemArtFor(q))).toEqual([
      "few",
      "pile",
      "pouch",
      "briefcase",
      "safe",
      "barrel",
      "truck",
      "vault",
    ]);
  });
  it("nominal Valorant semuanya bergambar beda", () => {
    const arts = [475, 1000, 2050, 3650, 5350, 11000].map((q) => itemArtFor(q, "vp"));
    expect(new Set(arts).size).toBe(6);
  });
});

describe("itemThemeFor (D-064)", () => {
  it.each([
    ["475 VP", "VALORANT", "vp"],
    ["325 UC", "PUBG Mobile", "uc"],
    ["128 CP", "Call of Duty Mobile", "cp"],
    ["300 Delta Coin", "Delta Force", "delta"],
    ["300 + 30 bonus Genesis Crystal", "Genshin Impact", "genesis"],
    ["60 Crystals", "Genshin Impact", "genesis"],
    ["60 Oneiric Shard", "Honkai: Star Rail", "oneiric"],
    ["240 Token", "Honor of Kings", "token"],
    ["800 Robux", "Roblox Login", "robux"],
    ["Voucher Roblox Rp 50.000", "Roblox", "voucher"],
    ["Google Play Rp 20.000", "Google Play", "voucher"],
    ["Saldo DANA 20.000", "DANA", "cash"],
    ["Pulsa 5.000", "Telkomsel", "pulsa"],
    ["300 Lunites", "Wuthering Waves", "crystal"],
    ["100 Bonds", "Arena Breakout", "coin"],
    ["172 Diamond", "Arena Legends", "gem"],
    ["Weekly Diamond Pass", "Mobile Legends: Bang Bang", "gem"],
    ["50 + 5 bonus", "Mobile Legends: Bang Bang", "gem"],
  ])("%s (%s) = %s", (item, game, theme) => {
    expect(itemThemeFor(item, game, 100)).toBe(theme);
  });
  it("pass mengikuti game; pilihan admin mengalahkan otomatis", () => {
    expect(itemThemeFor("Blessing of the Welkin Moon", "Genshin Impact", 1)).toBe("genesis");
    expect(iconTheme({ preset: "diamond", theme: "vp" })).toBe("vp");
    expect(iconTheme({ preset: "uc", theme: "vp" })).toBe("uc");
    expect(iconTheme({ preset: "star", theme: "vp" })).toBeNull();
  });
  it("semua tema bisa dipilih di CMS dan gambarnya ada", () => {
    for (const theme of ITEM_THEMES) {
      expect(isIconPreset(theme)).toBe(true);
      expect(existsSync(`apps/web/src/assets/items/${theme}/pass.webp`)).toBe(true);
    }
  });
});
