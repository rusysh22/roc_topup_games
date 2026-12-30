import { describe, expect, it } from "vitest";

import { byDisplayName, byPrice, onePerRegionGroup } from "../../apps/web/src/lib/catalog-order";

describe("urutan katalog toko (D-062)", () => {
  const games = [
    { id: "Voucher Demo", en: "Game Voucher" },
    { id: "arena Legends", en: "" },
    { id: "Mythic Quest", en: "Mythic Quest" },
    { id: "Arena 10", en: "Arena 10" },
    { id: "Arena 2", en: "Arena 2" },
  ];

  it("game urut abjad tanpa membedakan huruf besar, angka menurut nilainya", () => {
    expect(byDisplayName(games, "id", (g) => g).map((g) => g.id)).toEqual([
      "Arena 2",
      "Arena 10",
      "arena Legends",
      "Mythic Quest",
      "Voucher Demo",
    ]);
  });

  it("mengikuti nama yang tampil di bahasa pengunjung", () => {
    const en = byDisplayName(games, "en", (g) => g).map((g) => g.id);
    expect(en.indexOf("Voucher Demo")).toBeLessThan(en.indexOf("Mythic Quest"));
  });

  it("nominal dari termurah; harga sama mempertahankan urutan; tanpa harga di akhir", () => {
    const items = [
      { k: "a", p: 45_700n },
      { k: "b", p: undefined },
      { k: "c", p: 23_300n },
      { k: "d", p: 45_700n },
      { k: "e", p: 9_007_199_254_740_993n },
    ];
    expect(byPrice(items, (i) => i.p).map((i) => i.k)).toEqual(["c", "a", "d", "e", "b"]);
    expect(items[0]!.k).toBe("a");
  });

  it("varian region jadi satu entri; Indonesia mewakili; tanpa grup tetap sendiri", () => {
    const g = (slug: string, regionGroup: string, region: string, sortOrder = 0) => ({
      slug,
      regionGroup,
      region,
      sortOrder,
    });
    const out = onePerRegionGroup(
      [
        g("ml-my", "mlbb", "MY", 1),
        g("free-fire", "", "ID"),
        g("ml-id", " mlbb ", "id", 9),
        g("pubg-sg", "pubg", "SG", 5),
        g("pubg-global", "pubg", "Global", 2),
        g("valorant", "", ""),
      ],
      (x) => x,
    );
    expect(out.map((o) => [o.item.slug, o.variants.length])).toEqual([
      ["ml-id", 2],
      ["free-fire", 1],
      ["pubg-global", 2],
      ["valorant", 1],
    ]);
  });
});
