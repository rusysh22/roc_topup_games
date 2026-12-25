import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { removeSolidBackground } from "../../apps/web/src/server/media/remove-bg";

/** 64×64 latar putih + kotak ungu 24×24 di tengah, dengan titik putih di dalam kotak. */
async function sample(): Promise<Uint8Array> {
  const w = 64;
  const raw = Buffer.alloc(w * w * 3, 255);
  for (let y = 20; y < 44; y++) {
    for (let x = 20; x < 44; x++) {
      const i = (y * w + x) * 3;
      const inner = x >= 30 && x < 34 && y >= 30 && y < 34;
      raw[i] = inner ? 255 : 120;
      raw[i + 1] = inner ? 255 : 60;
      raw[i + 2] = 255;
    }
  }
  return new Uint8Array(
    await sharp(raw, { raw: { width: w, height: w, channels: 3 } })
      .png()
      .toBuffer(),
  );
}

describe("hapus latar polos ikon (D-046)", () => {
  it("latar putih jadi transparan, dipangkas ke isi, putih di DALAM ikon tetap utuh", async () => {
    const out = await removeSolidBackground(await sample());
    const { data, info } = await sharp(out)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    // Dipangkas: tinggal kotak 24×24.
    expect(info.width).toBe(24);
    expect(info.height).toBe(24);
    const alphaAt = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
    expect(alphaAt(0, 0)).toBe(255); // tepi kotak ungu
    expect(alphaAt(12, 12)).toBe(255); // titik putih di dalam ikon tidak ikut terhapus
  });

  it("latar ramai (sudut beda warna) dibiarkan apa adanya", async () => {
    const raw = Buffer.alloc(16 * 16 * 3, 0);
    raw.fill(255, 0, 3); // sudut kiri atas putih, lainnya hitam
    const png = new Uint8Array(
      await sharp(raw, { raw: { width: 16, height: 16, channels: 3 } })
        .png()
        .toBuffer(),
    );
    const out = await removeSolidBackground(png);
    const { data } = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(data[3]).toBe(255);
  });
});
