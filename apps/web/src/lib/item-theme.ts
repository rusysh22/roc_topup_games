import type { ItemArt } from "./item-art";

/**
 * Tema gambar nominal (D-064): tiap mata uang game punya token & warna wadah sendiri.
 * `gem` = diamond biru. Gambar ada di `assets/items/<tema>/`.
 */
export const ITEM_THEMES = [
  "gem",
  "vp",
  "uc",
  "cp",
  "delta",
  "genesis",
  "oneiric",
  "token",
  "crystal",
  "robux",
  "coin",
  "cash",
  "pulsa",
  "voucher",
] as const;
export type ItemTheme = (typeof ITEM_THEMES)[number];

export function isItemTheme(v: string): v is ItemTheme {
  return (ITEM_THEMES as readonly string[]).includes(v);
}

/** Satuan yang pasti menunjuk satu tema, apa pun gamenya. */
const BY_UNIT: readonly (readonly [RegExp, ItemTheme])[] = [
  [/\bdiamonds?\b|\bberlian\b/, "gem"],
  [/\bvp\b|valorant points?/, "vp"],
  [/\buc\b|unknown cash/, "uc"],
  [/\bcp\b/, "cp"],
  [/delta coins?/, "delta"],
  [/genesis crystals?/, "genesis"],
  [/oneiric shards?/, "oneiric"],
  [/\brobux\b/, "robux"],
  [/\bpulsa\b|paket data/, "pulsa"],
  [/\bsaldo\b|\b(dana|ovo|gopay|shopeepay|linkaja)\b/, "cash"],
  [/vouchers?\b|gift ?card|google play|wallet code|steam wallet/, "voucher"],
];

/** Item tanpa satuan khas (mis. "Monthly Pass") mengikuti gamenya. */
const BY_GAME: readonly (readonly [RegExp, ItemTheme])[] = [
  [/valorant/, "vp"],
  [/pubg/, "uc"],
  [/call of duty/, "cp"],
  [/delta force/, "delta"],
  [/genshin/, "genesis"],
  [/star rail/, "oneiric"],
  [/honor of kings/, "token"],
  [/roblox/, "robux"],
  [/google play|steam/, "voucher"],
];

/** Satuan umum yang dipakai banyak game. */
const BY_GENERIC: readonly (readonly [RegExp, ItemTheme])[] = [
  [/\btokens?\b/, "token"],
  [
    /crystals?\b|\bkristal\b|\bshards?\b|\bquartz\b|\blunites?\b|\bgems?\b|\bjades?\b|\bruby\b|\bmonochromes?\b/,
    "crystal",
  ],
];

export function itemThemeFor(itemName: string, gameName: string, qty: number): ItemTheme {
  const item = itemName.toLowerCase();
  const game = gameName.toLowerCase();
  const find = (rules: typeof BY_UNIT, text: string) => rules.find(([re]) => re.test(text))?.[1];
  const known = find(BY_UNIT, item) ?? find(BY_GAME, game) ?? find(BY_GENERIC, item);
  if (known) return known;
  // Mata uang yang belum dikenal (Bonds, Zeny, …) = koin; nama tanpa satuan & pass = diamond.
  const unit = item.replace(/\bbonus\b/g, "").match(/[a-z]{2,}/);
  return qty > 1 && unit ? "coin" : "gem";
}

/** Batas atas (eksklusif) jumlah untuk few, pile, pouch, briefcase, safe, barrel, truck. */
const STEPS: Record<ItemTheme, readonly number[]> = {
  gem: [70, 150, 200, 350, 700, 1800, 3500],
  crystal: [70, 150, 350, 700, 1500, 3000, 6000],
  coin: [70, 150, 350, 700, 1500, 3000, 6000],
  robux: [100, 300, 600, 1200, 2500, 5000, 10000],
  vp: [300, 700, 1500, 2600, 4500, 7000, 10000],
  uc: [100, 400, 800, 1400, 2500, 4500, 7000],
  cp: [50, 100, 200, 500, 1000, 2000, 5000],
  delta: [100, 400, 900, 1500, 2500, 5000, 8000],
  genesis: [100, 400, 700, 1500, 3000, 6000, 8000],
  oneiric: [100, 400, 700, 1500, 3000, 6000, 8000],
  token: [50, 150, 300, 600, 1000, 2000, 6000],
  // Rupiah.
  cash: [30_000, 75_000, 150_000, 300_000, 750_000, 1_500_000, 5_000_000],
  voucher: [30_000, 75_000, 150_000, 300_000, 750_000, 1_500_000, 5_000_000],
  pulsa: [7_500, 15_000, 30_000, 75_000, 150_000, 300_000, 1_000_000],
};
const ORDER = ["few", "pile", "pouch", "briefcase", "safe", "barrel", "truck"] as const;

/** Makin besar jumlahnya, makin besar wadahnya; tanpa jumlah (Weekly Pass dsb.) = kartu pass. */
export function itemArtFor(qty: number, theme: ItemTheme = "gem"): ItemArt {
  if (qty < 2) return "pass";
  const i = STEPS[theme].findIndex((below) => qty < below);
  return i < 0 ? "vault" : ORDER[i]!;
}
