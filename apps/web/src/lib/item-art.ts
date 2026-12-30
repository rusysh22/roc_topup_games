/** Gambar nominal diamond (D-061): makin besar jumlahnya, makin besar wadahnya. */
export const ITEM_ARTS = [
  "pass",
  "few",
  "pile",
  "pouch",
  "briefcase",
  "safe",
  "barrel",
  "truck",
  "vault",
] as const;
export type ItemArt = (typeof ITEM_ARTS)[number];

/** Batas atas (eksklusif) jumlah diamond per gambar; di atas semuanya = brankas gedung. */
const STEPS: readonly (readonly [number, ItemArt])[] = [
  [2, "pass"], // item tanpa jumlah: Weekly Pass, Starlight, dst.
  [70, "few"],
  [150, "pile"],
  [200, "pouch"],
  [350, "briefcase"],
  [700, "safe"],
  [1800, "barrel"],
  [3500, "truck"],
];

export function itemArtFor(qty: number): ItemArt {
  return STEPS.find(([below]) => qty < below)?.[1] ?? "vault";
}
