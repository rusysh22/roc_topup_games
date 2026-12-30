import { describe, expect, it } from "vitest";

import { itemArtFor } from "../../apps/web/src/lib/item-art";

describe("itemArtFor", () => {
  it("item tanpa jumlah memakai gambar kartu pass", () => {
    expect(itemArtFor(0)).toBe("pass");
    expect(itemArtFor(1)).toBe("pass");
  });
  it("wadah membesar mengikuti jumlah", () => {
    expect([59, 85, 170, 296, 568, 875, 2010, 4830].map(itemArtFor)).toEqual([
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
  it("batas persis masuk ke wadah berikutnya", () => {
    expect(itemArtFor(69)).toBe("few");
    expect(itemArtFor(70)).toBe("pile");
    expect(itemArtFor(3500)).toBe("vault");
  });
});
