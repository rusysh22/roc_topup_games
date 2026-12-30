import { describe, expect, it } from "vitest";

import { mentionsPromoValue } from "../../apps/web/src/lib/promo-text";

describe("kalimat promo yang mengulang nilai di gambar kartu (D-065)", () => {
  it.each(["Diskon 10% maks Rp5.000", "Hemat 5rb", "Get IDR 15,000 off", "Potongan 10 persen"])(
    "mengulang nilai: %s",
    (text) => expect(mentionsPromoValue(text)).toBe(true),
  );
  it.each(["Khusus malam minggu", "Untuk 3 game, 86 diamond", ""])("tidak mengulang: %s", (text) =>
    expect(mentionsPromoValue(text)).toBe(false),
  );
});
