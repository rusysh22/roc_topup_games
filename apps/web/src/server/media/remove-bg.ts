import "server-only";

import sharp from "sharp";

/**
 * Hapus latar polos dari ikon (D-046) — opsi "hapus latar" di CMS. Warna latar diambil dari
 * rata-rata 4 sudut; piksel yang mirip warna itu dijadikan transparan dengan tepi halus.
 * Cocok untuk ikon berlatar putih/hitam/warna rata (kasus umum aset top up). Foto berlatar
 * ramai tidak didukung: bila sudut-sudutnya tidak seragam, gambar dibiarkan apa adanya.
 * Hasil: PNG, dipangkas ke isi, maks 256 px.
 */
const HARD = 28; // jarak warna ≤ ini → transparan penuh
const SOFT = 72; // HARD..SOFT → transparansi bertahap (anti-alias)
const CORNER_SPREAD = 60; // sudut berbeda lebih dari ini → bukan latar polos

export async function removeSolidBackground(input: Uint8Array): Promise<Uint8Array> {
  const { data, info } = await sharp(input)
    .rotate()
    .resize(512, 512, { fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const px = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return [data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!] as const;
  };
  const corners = [px(0, 0), px(w - 1, 0), px(0, h - 1), px(w - 1, h - 1)];
  const opaque = corners.filter((c) => c[3] > 200);
  // Sudah transparan di sudut → anggap latar sudah bersih.
  if (opaque.length < 3) return finalize(sharp(data, { raw: info }));

  const bg = [0, 1, 2].map((k) => opaque.reduce((sum, c) => sum + c[k]!, 0) / opaque.length);
  const dist = (r: number, g: number, b: number) =>
    Math.sqrt((r - bg[0]!) ** 2 + (g - bg[1]!) ** 2 + (b - bg[2]!) ** 2);
  if (opaque.some((c) => dist(c[0], c[1], c[2]) > CORNER_SPREAD)) {
    return finalize(sharp(input).rotate());
  }

  // Flood fill dari tepi: hanya latar yang tersambung ke pinggir yang dibuang, sehingga
  // warna serupa di dalam ikon (mis. kilau putih di berlian) tetap utuh.
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length > 0) {
    const p = stack.pop()!;
    if (seen[p]) continue;
    const i = p * 4;
    const d = dist(data[i]!, data[i + 1]!, data[i + 2]!);
    if (d > SOFT) continue;
    seen[p] = 1;
    const alpha = d <= HARD ? 0 : Math.round(((d - HARD) / (SOFT - HARD)) * 255);
    data[i + 3] = Math.min(data[i + 3]!, alpha);
    if (d > HARD) continue; // tepi: jangan merambat ke isi ikon
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - w);
    if (y < h - 1) stack.push(p + w);
  }
  return finalize(sharp(data, { raw: info }));
}

async function finalize(img: ReturnType<typeof sharp>): Promise<Uint8Array> {
  const png: Buffer = await img.png().toBuffer();
  const out: Buffer = await sharp(png)
    .trim({ threshold: 1 })
    .resize(256, 256, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
  return new Uint8Array(out);
}
