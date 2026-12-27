/**
 * DATA DEMO — pratinjau dashboard akun (Batch 01A, D-022).
 *
 * Bukan data pelanggan asli. Semua nama, ID, dan nominal adalah contoh. Halaman akun
 * menampilkan label "Demo" selama sumber datanya file ini. Batch 04 (auth) & Batch 07
 * (saldo/poin) mengganti sumbernya dengan data sesi + ledger DB; bentuk tipe dipertahankan.
 * Uang = bigint Rupiah (04 DON'T #1).
 */

export type { Tier } from "@/server/catalog/pricing";
import type { Tier } from "@/server/catalog/pricing";
export type OrderStatus = "success" | "processing" | "pending" | "failed";

export type DemoUser = {
  name: string;
  email: string;
  /** Nomor WA tersamarkan untuk tampilan. */
  whatsappMasked: string;
  tier: Tier;
  memberSince: Date;
  passwordChangedAt: Date;
};

export type DemoOrder = {
  invoice: string;
  game: string;
  initials: string;
  slug: string;
  item: string;
  account: string;
  amount: bigint;
  /** Nama metode bayar (merek), atau `BALANCE` untuk saldo akun (diterjemahkan di UI). */
  method: string;
  status: OrderStatus;
  createdAt: Date;
};

export type BalanceType = "topup" | "payment" | "refund";
export type DemoBalanceEntry = {
  id: string;
  type: BalanceType;
  /** Positif = masuk, negatif = keluar. */
  amount: bigint;
  reference: string;
  createdAt: Date;
};

export type PointType = "earn" | "redeem" | "expire";
export type DemoPointEntry = {
  id: string;
  type: PointType;
  points: number;
  reference: string;
  createdAt: Date;
};

export type DemoGameId = {
  id: string;
  label: string;
  game: string;
  initials: string;
  slug: string;
  accountId: string;
  nickname: string;
};

export type DemoSession = {
  id: string;
  device: string;
  location: string;
  lastActive: Date;
  current: boolean;
};

const at = (iso: string) => new Date(iso);

export const DEMO_USER: DemoUser = {
  name: "Raka Pratama",
  email: "raka.demo@contoh.id",
  whatsappMasked: "0812 •••• 4821",
  tier: "MEMBER",
  memberSince: at("2026-03-14T03:00:00Z"),
  passwordChangedAt: at("2026-10-02T12:10:00Z"),
};

/** Terbaru di atas. */
export const DEMO_ORDERS: readonly DemoOrder[] = [
  {
    invoice: "RD-261211-K7P2QX",
    game: "Mobile Legends",
    initials: "ML",
    slug: "mobile-legends",
    item: "172 Diamonds",
    account: "123456789 (2345) · RakaGG",
    amount: 45_000n,
    method: "QRIS",
    status: "processing",
    createdAt: at("2026-12-11T10:48:00Z"),
  },
  {
    invoice: "RD-261210-9LM3TA",
    game: "Free Fire",
    initials: "FF",
    slug: "free-fire",
    item: "140 Diamonds",
    account: "9876543210 · RakaFF",
    amount: 19_000n,
    method: "BALANCE",
    status: "success",
    createdAt: at("2026-12-10T13:05:00Z"),
  },
  {
    invoice: "RD-261208-B2X8NV",
    game: "Genshin Impact",
    initials: "GI",
    slug: "genshin-impact",
    item: "Blessing of the Welkin Moon",
    account: "812345678 · Asia",
    amount: 79_000n,
    method: "DANA",
    status: "pending",
    createdAt: at("2026-12-08T14:20:00Z"),
  },
  {
    invoice: "RD-261205-Q4H6RD",
    game: "Mobile Legends",
    initials: "ML",
    slug: "mobile-legends",
    item: "Weekly Diamond Pass",
    account: "123456789 (2345) · RakaGG",
    amount: 27_500n,
    method: "BALANCE",
    status: "success",
    createdAt: at("2026-12-05T11:32:00Z"),
  },
  {
    invoice: "RD-261203-ZT5W1C",
    game: "PUBG Mobile",
    initials: "PM",
    slug: "pubg-mobile",
    item: "325 UC",
    account: "5123456789 · RakaPM",
    amount: 75_000n,
    method: "BCA Virtual Account",
    status: "failed",
    createdAt: at("2026-12-03T08:15:00Z"),
  },
  {
    invoice: "RD-261128-M8D0SJ",
    game: "Valorant",
    initials: "VA",
    slug: "valorant",
    item: "475 Points",
    account: "RakaVAL#ID1",
    amount: 52_000n,
    method: "GoPay",
    status: "success",
    createdAt: at("2026-11-28T15:44:00Z"),
  },
  {
    invoice: "RD-261120-F1N7UE",
    game: "Mobile Legends",
    initials: "ML",
    slug: "mobile-legends",
    item: "86 Diamonds",
    account: "123456789 (2345) · RakaGG",
    amount: 23_590n,
    method: "QRIS",
    status: "success",
    createdAt: at("2026-11-20T09:02:00Z"),
  },
];

/** Terlama di atas (urutan ledger). Saldo berjalan dihitung, bukan ditulis tangan. */
const BALANCE_LEDGER: readonly DemoBalanceEntry[] = [
  {
    id: "b1",
    type: "topup",
    amount: 100_000n,
    reference: "QRIS",
    createdAt: at("2026-11-18T05:10:00Z"),
  },
  {
    id: "b2",
    type: "topup",
    amount: 100_000n,
    reference: "BCA Virtual Account",
    createdAt: at("2026-12-01T02:30:00Z"),
  },
  {
    id: "b4",
    type: "refund",
    amount: 75_000n,
    reference: "RD-261203-ZT5W1C",
    createdAt: at("2026-12-03T08:41:00Z"),
  },
  {
    id: "b5",
    type: "payment",
    amount: -27_500n,
    reference: "RD-261205-Q4H6RD",
    createdAt: at("2026-12-05T11:32:00Z"),
  },
  {
    id: "b6",
    type: "payment",
    amount: -19_000n,
    reference: "RD-261210-9LM3TA",
    createdAt: at("2026-12-10T13:05:00Z"),
  },
];

export type BalanceRow = DemoBalanceEntry & { balanceAfter: bigint };

/** Mutasi dengan saldo berjalan, terbaru di atas. */
export function balanceHistory(ledger: readonly DemoBalanceEntry[] = BALANCE_LEDGER): BalanceRow[] {
  let running = 0n;
  const rows = ledger.map((entry) => {
    running += entry.amount;
    return { ...entry, balanceAfter: running };
  });
  return rows.reverse();
}

export function currentBalance(ledger: readonly DemoBalanceEntry[] = BALANCE_LEDGER): bigint {
  return ledger.reduce((sum, entry) => sum + entry.amount, 0n);
}

const POINT_LEDGER: readonly DemoPointEntry[] = [
  {
    id: "p1",
    type: "earn",
    points: 640,
    reference: "Bonus member baru",
    createdAt: at("2026-03-14T03:00:00Z"),
  },
  {
    id: "p2",
    type: "earn",
    points: 480,
    reference: "RD-260702-A1C9EF",
    createdAt: at("2026-07-02T10:00:00Z"),
  },
  {
    id: "p3",
    type: "expire",
    points: -120,
    reference: "FIFO",
    createdAt: at("2026-09-30T17:00:00Z"),
  },
  {
    id: "p4",
    type: "earn",
    points: 24,
    reference: "RD-261120-F1N7UE",
    createdAt: at("2026-11-20T09:05:00Z"),
  },
  {
    id: "p5",
    type: "earn",
    points: 52,
    reference: "RD-261128-M8D0SJ",
    createdAt: at("2026-11-28T15:47:00Z"),
  },
  {
    id: "p6",
    type: "redeem",
    points: -200,
    reference: "RD-261205-Q4H6RD",
    createdAt: at("2026-12-05T11:32:00Z"),
  },
  {
    id: "p7",
    type: "earn",
    points: 28,
    reference: "RD-261205-Q4H6RD",
    createdAt: at("2026-12-05T11:35:00Z"),
  },
  {
    id: "p8",
    type: "earn",
    points: 19,
    reference: "RD-261210-9LM3TA",
    createdAt: at("2026-12-10T13:08:00Z"),
  },
];

export function pointHistory(): DemoPointEntry[] {
  return [...POINT_LEDGER].reverse();
}

export function currentPoints(): number {
  return POINT_LEDGER.reduce((sum, entry) => sum + entry.points, 0);
}

export const DEMO_POINTS_EXPIRING = { points: 320, date: at("2027-01-31T16:59:00Z") };

export const MAX_GAME_IDS = 20;

export const DEMO_GAME_IDS: readonly DemoGameId[] = [
  {
    id: "g1",
    label: "Akun utama",
    game: "Mobile Legends",
    initials: "ML",
    slug: "mobile-legends",
    accountId: "123456789 (2345)",
    nickname: "RakaGG",
  },
  {
    id: "g2",
    label: "Akun adik",
    game: "Mobile Legends",
    initials: "ML",
    slug: "mobile-legends",
    accountId: "556677889 (1021)",
    nickname: "DimasML",
  },
  {
    id: "g3",
    label: "Main",
    game: "Free Fire",
    initials: "FF",
    slug: "free-fire",
    accountId: "9876543210",
    nickname: "RakaFF",
  },
  {
    id: "g4",
    label: "Asia",
    game: "Genshin Impact",
    initials: "GI",
    slug: "genshin-impact",
    accountId: "812345678",
    nickname: "Traveler Raka",
  },
  {
    id: "g5",
    label: "Squad",
    game: "PUBG Mobile",
    initials: "PM",
    slug: "pubg-mobile",
    accountId: "5123456789",
    nickname: "RakaPM",
  },
];

export const DEMO_SESSIONS: readonly DemoSession[] = [
  {
    id: "s1",
    device: "Chrome · Windows",
    location: "Jakarta, ID",
    lastActive: at("2026-12-11T10:50:00Z"),
    current: true,
  },
  {
    id: "s2",
    device: "Chrome · Android",
    location: "Ponorogo, ID",
    lastActive: at("2026-12-09T13:12:00Z"),
    current: false,
  },
  {
    id: "s3",
    device: "Safari · iPhone",
    location: "Surabaya, ID",
    lastActive: at("2026-11-30T01:40:00Z"),
    current: false,
  },
];

/** Nominal isi saldo cepat (min/maks dari CMS di Batch 07; di sini contoh). */
export const TOPUP_PRESETS: readonly bigint[] = [50_000n, 100_000n, 200_000n, 500_000n];
export const TOPUP_MIN = 10_000n;
export const TOPUP_MAX = 10_000_000n;

/** Kunci contoh 2FA (contoh base32 yang lazim di dokumentasi TOTP), hanya untuk tampilan demo. */
export const DEMO_TOTP_SECRET = "JBSW Y3DP EHPK 3PXP";
