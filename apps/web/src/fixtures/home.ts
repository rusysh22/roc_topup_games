import type {
  Banner,
  ContinueItem,
  FlashItem,
  HotItem,
  Product,
  TrustData,
} from "@/components/store/types";

/**
 * Data STATIS beranda — Batch 01. Sejak Batch 02 hanya dipakai `/dev/ui` (showcase) (12_BATCH_PROMPTS §BATCH 01).
 * Diambil dari isi design/mockup.html. Mulai Batch 02 diganti data katalog & banner dari
 * DB/CMS dengan bentuk yang sama, jadi komponen tidak perlu berubah.
 *
 * Teks konten CMS bilingual (I18N-03) → `L10n`. Uang = bigint Rupiah.
 */

type CategoryKey = "games" | "voucher" | "pulsa" | "ewallet" | "live";

export const banners: readonly Banner[] = [
  {
    id: "weekly-pass",
    tag: { id: "Promo minggu ini", en: "This week's deal" },
    title: {
      id: ["Weekly Pass ", "hemat 20%", " untuk member baru"],
      en: ["Weekly Pass ", "20% off", " for new members"],
    },
    cta: { id: "Top up sekarang", en: "Top up now" },
    href: "/topup/mobile-legends",
    big: "-20%",
  },
  {
    id: "qris-free",
    tag: { id: "Bayar pakai QRIS", en: "Pay with QRIS" },
    title: {
      id: ["Biaya QRIS ", "gratis", " untuk semua game"],
      en: ["QRIS fee is ", "free", " for every game"],
    },
    cta: { id: "Lihat game", en: "Browse games" },
    href: "/topup/free-fire",
    big: "Rp 0",
  },
  {
    id: "genshin-bonus",
    tag: { id: "Bonus top up", en: "Top-up bonus" },
    title: {
      id: ["Genesis Crystal ", "bonus 2×", " pembelian pertama"],
      en: ["Genesis Crystal ", "2× bonus", " on first purchase"],
    },
    cta: { id: "Ambil bonus", en: "Claim bonus" },
    href: "/topup/genshin-impact",
    big: "2×",
  },
] as const;

export const continueItems: readonly ContinueItem[] = [
  {
    slug: "mobile-legends",
    name: "Mobile Legends",
    initials: "ML",
    account: { id: "ID 1234•••• (7890)", en: "ID 1234•••• (7890)" },
  },
  {
    slug: "free-fire",
    name: "Free Fire",
    initials: "FF",
    account: { id: "ID 5566••••", en: "ID 5566••••" },
  },
  {
    slug: "genshin-impact",
    name: "Genshin Impact",
    initials: "GI",
    account: { id: "UID 8001•••• · Asia", en: "UID 8001•••• · Asia" },
  },
];

export const flashSale: readonly FlashItem[] = [
  {
    slug: "mobile-legends",
    game: "Mobile Legends",
    item: { id: "172 Diamond", en: "172 Diamonds" },
    price: 39_900n,
    compareAt: 47_000n,
    stockLeft: 28,
    stockTotal: 100,
  },
  {
    slug: "free-fire",
    game: "Free Fire",
    item: { id: "140 Diamond", en: "140 Diamonds" },
    price: 17_500n,
    compareAt: 20_000n,
    stockLeft: 55,
    stockTotal: 100,
  },
  {
    slug: "valorant",
    game: "Valorant",
    item: { id: "475 VP", en: "475 VP" },
    price: 52_000n,
    compareAt: 57_000n,
    stockLeft: 6,
    stockTotal: 50,
  },
  {
    slug: "pubg-mobile",
    game: "PUBG Mobile",
    item: { id: "325 UC", en: "325 UC" },
    price: 71_000n,
    compareAt: 79_000n,
    stockLeft: 70,
    stockTotal: 100,
  },
];

export const hotItems: readonly HotItem[] = [
  {
    slug: "mobile-legends",
    name: "Mobile Legends",
    initials: "ML",
    detail: { id: "Indonesia", en: "Indonesia" },
  },
  { slug: "roblox", name: "Roblox", initials: "RBX", detail: { id: "Username", en: "Username" } },
  {
    slug: "genshin-impact",
    name: "Genshin Impact",
    initials: "GI",
    detail: { id: "Semua server", en: "All servers" },
  },
  {
    slug: "valorant",
    name: "Valorant",
    initials: "VAL",
    detail: { id: "Indonesia", en: "Indonesia" },
  },
  {
    slug: "mobile-legends-my",
    name: "Mobile Legends",
    initials: "ML",
    detail: { id: "Malaysia", en: "Malaysia" },
  },
  {
    slug: "mobile-legends-global",
    name: "Mobile Legends",
    initials: "ML",
    detail: { id: "Global", en: "Global" },
  },
  {
    slug: "roblox-gift-card",
    name: "Roblox Gift Card",
    initials: "RBX",
    detail: { id: "Voucher", en: "Voucher" },
  },
  { slug: "poppo-live", name: "Poppo Live", initials: "PL", detail: { id: "Koin", en: "Coins" } },
];

export const categoryOrder: readonly CategoryKey[] = [
  "games",
  "voucher",
  "pulsa",
  "ewallet",
  "live",
];

export const products: readonly Product[] = [
  // Games — 12 pertama sama dengan mockup; sisanya untuk "Tampilkan lebih banyak".
  {
    slug: "mobile-legends",
    name: "Mobile Legends",
    publisher: "Moonton",
    initials: "ML",
    art: 1,
    region: "ID",
    category: "games",
  },
  {
    slug: "free-fire",
    name: "Free Fire",
    publisher: "Garena",
    initials: "FF",
    art: 2,
    region: "ID",
    category: "games",
  },
  {
    slug: "valorant",
    name: "Valorant",
    publisher: "Riot Games",
    initials: "VAL",
    art: 3,
    region: "ID",
    category: "games",
  },
  {
    slug: "genshin-impact",
    name: "Genshin Impact",
    publisher: "HoYoverse",
    initials: "GI",
    art: 4,
    category: "games",
  },
  {
    slug: "pubg-mobile",
    name: "PUBG Mobile",
    publisher: "Level Infinite",
    initials: "PUBG",
    art: 5,
    region: "ID",
    category: "games",
  },
  {
    slug: "honor-of-kings",
    name: "Honor of Kings",
    publisher: "Level Infinite",
    initials: "HOK",
    art: 6,
    category: "games",
  },
  {
    slug: "call-of-duty-mobile",
    name: "Call of Duty Mobile",
    publisher: "Activision",
    initials: "CODM",
    art: 1,
    category: "games",
  },
  {
    slug: "honkai-star-rail",
    name: "Honkai: Star Rail",
    publisher: "HoYoverse",
    initials: "HSR",
    art: 2,
    category: "games",
  },
  {
    slug: "mobile-legends-my",
    name: "Mobile Legends",
    publisher: "Moonton",
    initials: "ML",
    art: 3,
    region: "MY",
    category: "games",
  },
  {
    slug: "wuthering-waves",
    name: "Wuthering Waves",
    publisher: "Kuro Games",
    initials: "WW",
    art: 4,
    category: "games",
  },
  {
    slug: "delta-force",
    name: "Delta Force",
    publisher: "TiMi Studio",
    initials: "DF",
    art: 5,
    category: "games",
  },
  {
    slug: "arena-breakout",
    name: "Arena Breakout",
    publisher: "MoreFun Studios",
    initials: "AB",
    art: 6,
    category: "games",
  },
  {
    slug: "roblox",
    name: "Roblox",
    publisher: "Roblox Corporation",
    initials: "RBX",
    art: 1,
    category: "games",
  },
  {
    slug: "zenless-zone-zero",
    name: "Zenless Zone Zero",
    publisher: "HoYoverse",
    initials: "ZZZ",
    art: 2,
    category: "games",
  },
  {
    slug: "magic-chess",
    name: "Magic Chess: Go Go",
    publisher: "Moonton",
    initials: "MC",
    art: 3,
    region: "ID",
    category: "games",
  },
  {
    slug: "blood-strike",
    name: "Blood Strike",
    publisher: "NetEase",
    initials: "BS",
    art: 4,
    category: "games",
  },
  {
    slug: "eggy-party",
    name: "Eggy Party",
    publisher: "NetEase",
    initials: "EP",
    art: 5,
    category: "games",
  },
  {
    slug: "stumble-guys",
    name: "Stumble Guys",
    publisher: "Scopely",
    initials: "SG",
    art: 6,
    category: "games",
  },
  // Voucher
  {
    slug: "google-play",
    name: "Google Play",
    publisher: "Google",
    initials: "GP",
    art: 1,
    region: "ID",
    category: "voucher",
  },
  {
    slug: "steam-wallet",
    name: "Steam Wallet",
    publisher: "Valve",
    initials: "STM",
    art: 3,
    region: "ID",
    category: "voucher",
  },
  {
    slug: "roblox-gift-card",
    name: "Roblox Gift Card",
    publisher: "Roblox Corporation",
    initials: "RBX",
    art: 2,
    category: "voucher",
  },
  {
    slug: "playstation-store",
    name: "PlayStation Store",
    publisher: "Sony",
    initials: "PS",
    art: 4,
    region: "ID",
    category: "voucher",
  },
  {
    slug: "garena-shells",
    name: "Garena Shells",
    publisher: "Garena",
    initials: "GS",
    art: 5,
    category: "voucher",
  },
  {
    slug: "unipin-voucher",
    name: "UniPin Voucher",
    publisher: "UniPin",
    initials: "UP",
    art: 6,
    category: "voucher",
  },
  // Pulsa & data
  { slug: "telkomsel", name: "Telkomsel", initials: "TSEL", art: 2, category: "pulsa" },
  { slug: "indosat", name: "Indosat", initials: "ISAT", art: 3, category: "pulsa" },
  { slug: "xl-axiata", name: "XL", initials: "XL", art: 4, category: "pulsa" },
  { slug: "smartfren", name: "Smartfren", initials: "SF", art: 5, category: "pulsa" },
  // E-Wallet
  { slug: "dana", name: "DANA", initials: "DANA", art: 3, category: "ewallet" },
  { slug: "ovo", name: "OVO", initials: "OVO", art: 5, category: "ewallet" },
  { slug: "gopay", name: "GoPay", initials: "GPY", art: 1, category: "ewallet" },
  { slug: "shopeepay", name: "ShopeePay", initials: "SPAY", art: 2, category: "ewallet" },
  // Live streaming
  { slug: "poppo-live", name: "Poppo Live", initials: "PL", art: 6, category: "live" },
  { slug: "bigo-live", name: "Bigo Live", initials: "BIGO", art: 4, category: "live" },
  { slug: "tiktok-coins", name: "TikTok Coins", initials: "TT", art: 3, category: "live" },
  { slug: "mango-live", name: "Mango Live", initials: "MGO", art: 1, category: "live" },
];

/** Angka kepercayaan (H9). Rating disimpan berskala ×10 agar tanpa float. */
export const trust: TrustData = {
  transactions: 1_248_310,
  avgDeliverySeconds: 38,
  ratingX10: 49,
  reviews: 18_204,
  paymentMethods: 32,
};
