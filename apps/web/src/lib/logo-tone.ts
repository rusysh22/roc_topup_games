/** Hanya (nyaris) hitam. Warna tua seperti biru Mandiri (0,046) tetap tampil asli. */
const BLACK_LUMINANCE = 0.02;
/** Bagian logo yang hitam agar seluruh logo dianggap hilang di latar hitam. */
const BLACK_SHARE = 0.4;

const linear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Logo hitam? `rgba` = piksel RGBA berurutan (ImageData); piksel transparan diabaikan. */
export function isBlackLogo(rgba: ArrayLike<number>): boolean {
  let solid = 0;
  let black = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3]! <= 128) continue;
    solid++;
    const luminance =
      0.2126 * linear(rgba[i]!) + 0.7152 * linear(rgba[i + 1]!) + 0.0722 * linear(rgba[i + 2]!);
    if (luminance < BLACK_LUMINANCE) black++;
  }
  return solid > 0 && black / solid >= BLACK_SHARE;
}
