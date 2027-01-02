/**
 * Seed data DEMO untuk pengembangan — `npm run db:seed:dev`.
 *
 * - Nama game/produk GENERIK (bukan merek nyata) sampai aset & izin resmi tersedia (OI-05).
 * - Idempoten: aman dijalankan berulang (upsert berdasarkan kunci unik).
 * - JANGAN dijalankan di production: skrip menolak bila NODE_ENV=production.
 * - Pengguna CMS demo (Batch 04): akun Better Auth sungguhan — email terverifikasi, password,
 *   dan 2FA TOTP dengan rahasia yang diketahui (lihat `lib/auth/dev-credentials.ts`), supaya
 *   login CMS dev & E2E melewati alur yang sama dengan production.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient, type Prisma } from "../apps/web/src/generated/prisma/client";
import {
  base32,
  DEV_CMS_PASSWORD,
  DEV_CMS_TOTP_SECRET,
  devCredentials,
} from "../apps/web/src/lib/auth/dev-credentials";
import { withPiiEncryption } from "../apps/web/src/lib/pii/extension";
import {
  DEFAULT_MARKUP_BP,
  resolveTierPrices,
  TIERS,
} from "../apps/web/src/server/catalog/pricing";

if (process.env.NODE_ENV === "production") {
  console.error("seed-dev menolak berjalan di production.");
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL belum diisi (lihat .env.example).");
  process.exit(1);
}
const schema = process.env.DATABASE_SCHEMA;
// R12: nomor HP order/pengguna demo ikut terenkripsi (sama dengan klien aplikasi).
const db = withPiiEncryption(
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: url, max: 1 }, schema ? { schema } : undefined),
  }),
);

/** Salin aset dari `static/img/` ke media storage `apps/web/.data/media` agar URL `/api/media/*` sah. */
function seedMediaAsset(folder: "games" | "banners", sourceName: string): string | null {
  const srcPath = path.resolve("static/img", sourceName);
  if (!existsSync(srcPath)) return null;
  const bytes = readFileSync(srcPath);
  const ext =
    bytes[0] === 0x89 && bytes[1] === 0x50
      ? "png"
      : bytes[0] === 0xff && bytes[1] === 0xd8
        ? "jpg"
        : String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0) === "RIFF"
          ? "webp"
          : null;
  if (!ext) return null;
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 20);
  const key = `${folder}/seed${hash}.${ext}`;
  const mediaRoot = process.env.STORAGE_DIR
    ? path.resolve(process.env.STORAGE_DIR)
    : path.resolve("apps/web/.data/media");
  const dest = path.join(mediaRoot, key);
  if (!existsSync(dest)) {
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, bytes);
  }
  return key;
}

const GAME_ASSETS: Record<string, string> = {
  "arena-legends": "arena-legend.jpg",
  "sky-raiders": "sky-raider.jpeg",
  "mythic-quest": "mythicquest_art.jpg",
  "neon-drift": "neon drift-game.jpeg",
  "pixel-kingdom": "pixel-kingdom.jpg",
  "star-brawl": "pubg-avatar.jpg",
  "voucher-game-demo": "roblox-avatar.jpeg",
  "pulsa-demo": "freefire-avatar.jpg",
  "dompet-demo": "genshin-avatar.jpg",
  "live-coins-demo": "mlbb-avatar-2026.jpg",
};

const BANNER_ASSETS = ["mlbb-event-1.png", "valorant-event.png", "genshin-event.jpg"] as const;

const CMS_USERS = [
  { email: "owner@demo.local", name: "Owner Demo", role: "OWNER" },
  { email: "ops@demo.local", name: "Ops Demo", role: "OPS" },
  { email: "cs@demo.local", name: "CS Demo", role: "CS" },
  { email: "finance@demo.local", name: "Finance Demo", role: "FINANCE" },
  { email: "content@demo.local", name: "Konten Demo", role: "CONTENT" },
] as const;

const CATEGORIES = [
  { slug: "games", nameId: "Games", nameEn: "Games" },
  { slug: "voucher", nameId: "Voucher", nameEn: "Vouchers" },
  { slug: "pulsa", nameId: "Pulsa & Data", nameEn: "Mobile credit & data" },
  { slug: "ewallet", nameId: "E-Wallet", nameEn: "E-Wallet" },
  { slug: "live", nameId: "Live Streaming", nameEn: "Live Streaming" },
];

const SCHEMAS: Record<string, Prisma.InputJsonValue> = {
  "User ID + Zone ID": [
    {
      key: "userId",
      labelId: "User ID",
      labelEn: "User ID",
      type: "number",
      regex: "^\\d{6,12}$",
      placeholder: "12345678",
      options: "",
    },
    {
      key: "zoneId",
      labelId: "Zone ID",
      labelEn: "Zone ID",
      type: "number",
      regex: "^\\d{3,5}$",
      placeholder: "1234",
      options: "",
    },
  ],
  "Player ID": [
    {
      key: "userId",
      labelId: "Player ID",
      labelEn: "Player ID",
      type: "number",
      regex: "^\\d{8,12}$",
      placeholder: "123456789",
      options: "",
    },
  ],
  "UID + Server": [
    {
      key: "userId",
      labelId: "UID",
      labelEn: "UID",
      type: "number",
      regex: "^\\d{9,10}$",
      placeholder: "800123456",
      options: "",
    },
    {
      key: "server",
      labelId: "Server",
      labelEn: "Server",
      type: "select",
      regex: "",
      placeholder: "",
      options: "Asia,America,Europe,TW-HK-MO",
    },
  ],
  "Nomor HP": [
    {
      key: "phone",
      labelId: "Nomor HP",
      labelEn: "Phone number",
      type: "text",
      regex: "^(\\+62|62|0)8\\d{8,11}$",
      placeholder: "0812xxxxxxxx",
      options: "",
    },
  ],
};

type SkuSeed = {
  code: string;
  name: [string, string];
  base: number;
  bonus?: number;
  cost: number;
  best?: boolean;
};
type GameSeed = {
  slug: string;
  name: [string, string];
  publisher: string;
  category: string;
  schema: string;
  region: string;
  idCheck?: boolean;
  delivery?: "AUTO" | "MANUAL";
  status?: "ACTIVE" | "DRAFT";
  groups: { name: [string, string]; skus: SkuSeed[] }[];
};

const diamond = (
  prefix: string,
  unit: [string, string],
  rows: [number, number, number, boolean?][],
): SkuSeed[] =>
  rows.map(([base, bonus, cost, best]) => ({
    code: `${prefix}-${base + bonus}`,
    name: [`${base + bonus} ${unit[0]}`, `${base + bonus} ${unit[1]}`],
    base,
    bonus,
    cost,
    best,
  }));

const GAMES: GameSeed[] = [
  {
    slug: "arena-legends",
    name: ["Arena Legends", "Arena Legends"],
    publisher: "Demo Studio",
    category: "games",
    schema: "User ID + Zone ID",
    region: "ID",
    idCheck: true,
    groups: [
      {
        name: ["Diamond", "Diamonds"],
        skus: diamond(
          "AL-DM",
          ["Diamond", "Diamonds"],
          [
            [78, 8, 21_900, true],
            [156, 16, 43_100],
            [234, 23, 64_500],
            [625, 81, 172_000],
            [1860, 335, 535_000],
          ],
        ),
      },
      {
        name: ["Pass mingguan", "Weekly pass"],
        skus: [
          {
            code: "AL-WP",
            name: ["Pass mingguan", "Weekly pass"],
            base: 1,
            cost: 27_200,
            best: false,
          },
        ],
      },
    ],
  },
  {
    slug: "sky-raiders",
    name: ["Sky Raiders", "Sky Raiders"],
    publisher: "Demo Studio",
    category: "games",
    schema: "Player ID",
    region: "ID",
    idCheck: true,
    groups: [
      {
        name: ["Gem", "Gems"],
        skus: diamond(
          "SR-GM",
          ["Gem", "Gems"],
          [
            [70, 0, 9_400, true],
            [140, 0, 18_700],
            [355, 0, 46_500],
            [720, 0, 93_000],
          ],
        ),
      },
    ],
  },
  {
    slug: "mythic-quest",
    name: ["Mythic Quest", "Mythic Quest"],
    publisher: "Demo Interactive",
    category: "games",
    schema: "UID + Server",
    region: "Global",
    groups: [
      {
        name: ["Kristal", "Crystals"],
        skus: diamond(
          "MQ-CR",
          ["Kristal", "Crystals"],
          [
            [60, 0, 13_200],
            [300, 30, 66_000, true],
            [980, 110, 205_000],
          ],
        ),
      },
    ],
  },
  {
    slug: "neon-drift",
    name: ["Neon Drift", "Neon Drift"],
    publisher: "Demo Racing",
    category: "games",
    schema: "Player ID",
    region: "ID",
    groups: [
      {
        name: ["Koin", "Coins"],
        skus: diamond(
          "ND-CN",
          ["Koin", "Coins"],
          [
            [100, 0, 14_500],
            [500, 50, 70_000],
          ],
        ),
      },
    ],
  },
  {
    slug: "pixel-kingdom",
    name: ["Pixel Kingdom", "Pixel Kingdom"],
    publisher: "Demo Labs",
    category: "games",
    schema: "Player ID",
    region: "Global",
    delivery: "MANUAL",
    groups: [
      {
        name: ["Permata", "Gems"],
        skus: diamond(
          "PK-GM",
          ["Permata", "Gems"],
          [
            [120, 0, 15_800],
            [600, 60, 77_000],
          ],
        ),
      },
    ],
  },
  {
    slug: "star-brawl",
    name: ["Star Brawl", "Star Brawl"],
    publisher: "Demo Studio",
    category: "games",
    schema: "Player ID",
    region: "ID",
    status: "DRAFT",
    groups: [
      {
        name: ["Bintang", "Stars"],
        skus: diamond("SB-ST", ["Bintang", "Stars"], [[50, 0, 8_000]]),
      },
    ],
  },
  {
    slug: "voucher-game-demo",
    name: ["Voucher Game Demo", "Game Voucher Demo"],
    publisher: "Demo Store",
    category: "voucher",
    schema: "Nomor HP",
    region: "ID",
    groups: [
      {
        name: ["Voucher", "Voucher"],
        skus: [
          {
            code: "VG-50K",
            name: ["Voucher Rp 50.000", "IDR 50,000 voucher"],
            base: 50_000,
            cost: 49_000,
          },
          {
            code: "VG-100K",
            name: ["Voucher Rp 100.000", "IDR 100,000 voucher"],
            base: 100_000,
            cost: 97_500,
            best: true,
          },
        ],
      },
    ],
  },
  {
    slug: "pulsa-demo",
    name: ["Pulsa Demo", "Mobile Credit Demo"],
    publisher: "Operator Demo",
    category: "pulsa",
    schema: "Nomor HP",
    region: "ID",
    groups: [
      {
        name: ["Pulsa", "Credit"],
        skus: [
          { code: "PD-10K", name: ["Pulsa 10.000", "Credit 10,000"], base: 10_000, cost: 10_150 },
          { code: "PD-25K", name: ["Pulsa 25.000", "Credit 25,000"], base: 25_000, cost: 24_900 },
        ],
      },
    ],
  },
  {
    slug: "dompet-demo",
    name: ["Dompet Demo", "Wallet Demo"],
    publisher: "Wallet Demo",
    category: "ewallet",
    schema: "Nomor HP",
    region: "ID",
    groups: [
      {
        name: ["Saldo", "Balance"],
        skus: [
          { code: "DW-50K", name: ["Saldo 50.000", "Balance 50,000"], base: 50_000, cost: 50_500 },
        ],
      },
    ],
  },
  {
    slug: "live-coins-demo",
    name: ["Live Coins Demo", "Live Coins Demo"],
    publisher: "Live Demo",
    category: "live",
    schema: "Player ID",
    region: "ID",
    groups: [
      {
        name: ["Koin", "Coins"],
        skus: diamond(
          "LC-CN",
          ["Koin", "Coins"],
          [
            [100, 0, 15_000],
            [500, 0, 74_000],
          ],
        ),
      },
    ],
  },
];

/** Markup default per tier (D-015): Publik 8%, Member 6%, Reseller 3%. */
const MARKUP_BP = DEFAULT_MARKUP_BP;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/** Akun CMS demo: User + kredensial password + 2FA TOTP + tautan CmsUser. Idempoten. */
async function seedCmsUsers() {
  const password = process.env.SEED_CMS_PASSWORD || DEV_CMS_PASSWORD;
  const totpSecret = process.env.SEED_CMS_TOTP_SECRET || DEV_CMS_TOTP_SECRET;
  for (const u of CMS_USERS) {
    const key = u.role.toLowerCase();
    const creds = await devCredentials(
      password,
      totpSecret,
      Array.from(
        { length: 10 },
        (_, i) => `${key.slice(0, 4).padEnd(4, "x")}-${String(i).padStart(5, "0")}`,
      ),
    );
    const user = await db.user.upsert({
      where: { email: u.email },
      create: {
        id: `seed-user-${key}`,
        email: u.email,
        name: u.name,
        emailVerified: true,
        twoFactorEnabled: true,
      },
      update: { name: u.name, emailVerified: true, twoFactorEnabled: true },
    });
    await db.account.upsert({
      where: { id: `seed-account-${key}` },
      create: {
        id: `seed-account-${key}`,
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: creds.passwordHash,
      },
      update: { password: creds.passwordHash },
    });
    await db.twoFactor.upsert({
      where: { id: `seed-2fa-${key}` },
      create: {
        id: `seed-2fa-${key}`,
        userId: user.id,
        secret: creds.encryptedTotpSecret,
        backupCodes: creds.encryptedBackupCodes,
        verified: true,
      },
      update: {
        secret: creds.encryptedTotpSecret,
        backupCodes: creds.encryptedBackupCodes,
        verified: true,
        failedVerificationCount: 0,
        lockedUntil: null,
      },
    });
    await db.cmsUser.upsert({
      where: { email: u.email },
      create: { ...u, userId: user.id },
      update: { name: u.name, role: u.role, active: true, userId: user.id },
    });
  }
  console.log(
    `Akun CMS demo: ${CMS_USERS.map((u) => u.email).join(", ")}\n` +
      `  password: ${password === DEV_CMS_PASSWORD ? DEV_CMS_PASSWORD : "(dari SEED_CMS_PASSWORD)"}\n` +
      `  2FA (tambahkan ke aplikasi autentikator): otpauth://totp/Maple%20TopUp?secret=${base32(totpSecret)}&issuer=Maple%20TopUp`,
  );
}

async function main() {
  await seedCmsUsers();

  const supplier = await db.supplier.upsert({
    where: { code: "SANDBOX" },
    create: {
      code: "SANDBOX",
      name: "Sandbox (demo)",
      adapter: "SANDBOX_FAKE",
      balance: 5_000_000n,
      lowBalanceThreshold: 500_000n,
    },
    update: {},
  });

  const categoryIds: Record<string, string> = {};
  for (const [i, c] of CATEGORIES.entries()) {
    const row = await db.category.upsert({
      where: { slug: c.slug },
      create: { ...c, sortOrder: i * 10 },
      update: {},
    });
    categoryIds[c.slug] = row.id;
  }

  const schemaIds: Record<string, string> = {};
  for (const [name, fields] of Object.entries(SCHEMAS)) {
    const row = await db.accountSchema.upsert({
      where: { name },
      create: { name, fields },
      update: {},
    });
    schemaIds[name] = row.id;
  }

  let skuCount = 0;
  for (const [gi, g] of GAMES.entries()) {
    const assetName = GAME_ASSETS[g.slug];
    const seededCoverKey = assetName ? seedMediaAsset("games", assetName) : null;
    const existingGame = await db.game.findUnique({
      where: { slug: g.slug },
      select: { coverKey: true },
    });
    const game = await db.game.upsert({
      where: { slug: g.slug },
      create: {
        slug: g.slug,
        nameId: g.name[0],
        nameEn: g.name[1] === g.name[0] ? "" : g.name[1],
        publisher: g.publisher,
        categoryId: categoryIds[g.category]!,
        accountSchemaId: schemaIds[g.schema],
        deliveryType: g.delivery ?? "AUTO",
        supportsIdCheck: g.idCheck ?? false,
        region: g.region,
        coverKey: seededCoverKey,
        initials: initials(g.name[0]),
        status: g.status ?? "ACTIVE",
        sortOrder: gi * 10,
        howToId:
          "1. Masukkan data akun.\n2. Pilih nominal.\n3. Pilih metode bayar lalu bayar.\n4. Item masuk otomatis.",
        howToEn:
          "1. Enter your account data.\n2. Pick an item.\n3. Choose a payment method and pay.\n4. The item arrives automatically.",
        termsId: "Data DEMO untuk pengembangan. Bukan produk sungguhan.",
        termsEn: "DEMO data for development. Not a real product.",
      },
      update: seededCoverKey && !existingGame?.coverKey ? { coverKey: seededCoverKey } : {},
    });

    for (const [ri, grp] of g.groups.entries()) {
      const existing = await db.skuGroup.findFirst({
        where: { gameId: game.id, nameId: grp.name[0] },
      });
      const group =
        existing ??
        (await db.skuGroup.create({
          data: { gameId: game.id, nameId: grp.name[0], nameEn: grp.name[1], sortOrder: ri * 10 },
        }));

      for (const [si, s] of grp.skus.entries()) {
        const cost = BigInt(s.cost);
        const tiers = TIERS.map((tier) => ({
          tier,
          price: 0n,
          markupBp: MARKUP_BP[tier],
          markupFlat: 0n,
        }));
        const prices = resolveTierPrices({ mode: "MARKUP", cost, roundTo: 100, tiers });
        const sku = await db.sku.upsert({
          where: { code: s.code },
          create: {
            code: s.code,
            gameId: game.id,
            groupId: group.id,
            nameId: s.name[0],
            nameEn: s.name[1],
            baseQty: s.base,
            bonusQty: s.bonus ?? 0,
            deliveryType: g.delivery ?? "AUTO",
            bestSeller: s.best ?? false,
            pricingMode: "MARKUP",
            roundTo: 100,
            sortOrder: si * 10,
          },
          update: {},
        });
        for (const t of tiers) {
          await db.skuPrice.upsert({
            where: { skuId_tier: { skuId: sku.id, tier: t.tier } },
            create: {
              skuId: sku.id,
              tier: t.tier,
              price: prices[t.tier],
              markupBp: t.markupBp,
              markupFlat: 0n,
            },
            update: {},
          });
        }
        await db.skuSupplier.upsert({
          where: { skuId_supplierId: { skuId: sku.id, supplierId: supplier.id } },
          create: {
            skuId: sku.id,
            supplierId: supplier.id,
            supplierCode: s.code.toLowerCase(),
            costPrice: cost,
            priority: 1,
          },
          update: {},
        });
        skuCount++;
      }
    }
  }

  const banners = [
    {
      tagId: "Promo minggu ini",
      tagEn: "This week's deal",
      titleId: "Pass mingguan ",
      accentId: "hemat 20%",
      afterId: " untuk member baru",
      titleEn: "Weekly pass ",
      accentEn: "20% off",
      afterEn: " for new members",
      ctaId: "Top up sekarang",
      ctaEn: "Top up now",
      href: "/topup/arena-legends",
      big: "-20%",
    },
    {
      tagId: "Bayar pakai QRIS",
      tagEn: "Pay with QRIS",
      titleId: "Biaya QRIS ",
      accentId: "gratis",
      afterId: " untuk semua game",
      titleEn: "QRIS fee is ",
      accentEn: "free",
      afterEn: " for every game",
      ctaId: "Lihat game",
      ctaEn: "Browse games",
      href: "/topup/sky-raiders",
      big: "Rp 0",
    },
    {
      tagId: "Bonus top up",
      tagEn: "Top-up bonus",
      titleId: "Kristal ",
      accentId: "bonus 2×",
      afterId: " pembelian pertama",
      titleEn: "Crystals ",
      accentEn: "2× bonus",
      afterEn: " on first purchase",
      ctaId: "Ambil bonus",
      ctaEn: "Claim bonus",
      href: "/topup/mythic-quest",
      big: "2×",
    },
  ];
  if ((await db.banner.count()) === 0) {
    for (const [i, b] of banners.entries()) {
      const asset = BANNER_ASSETS[i];
      const imageKey = asset ? seedMediaAsset("banners", asset) : null;
      await db.banner.create({ data: { ...b, imageKey, status: "ACTIVE", sortOrder: i * 10 } });
    }
  } else {
    const existingBanners = await db.banner.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      take: BANNER_ASSETS.length,
    });
    for (const [i, row] of existingBanners.entries()) {
      if (row.imageKey) continue;
      const asset = BANNER_ASSETS[i];
      const imageKey = asset ? seedMediaAsset("banners", asset) : null;
      if (imageKey) {
        await db.banner.update({ where: { id: row.id }, data: { imageKey } });
      }
    }
  }

  await db.paymentMethod.upsert({
    where: { code: "BALANCE" },
    create: {
      code: "BALANCE",
      group: "BALANCE",
      gateway: "INTERNAL_WALLET",
      nameId: "Saldo Maple",
      nameEn: "Maple Balance",
      feeFlat: 0n,
      feeBp: 0,
      feePaidBy: "STORE",
      minAmount: 1n,
      maxAmount: 0n,
      expiryMinutes: 60,
      sortOrder: -10,
      active: true,
    },
    update: {},
  });

  // Metode bayar DEMO (D-023). Biaya diambil literal dari tabel `methods` di design/mockup.html —
  // ilustrasi, BUKAN tarif gateway sungguhan (OI-01). Kedaluwarsa = default 02 PAY-04.
  // Gateway SANDBOX_FAKE: tidak ada pembayaran nyata sampai Batch 05 + adapter resmi.
  const methods: {
    code: string;
    group: "QRIS" | "EWALLET" | "VA" | "RETAIL";
    name: string;
    flat?: number;
    bp?: number;
    min?: number;
  }[] = [
    { code: "QRIS", group: "QRIS", name: "QRIS", bp: 70 },
    { code: "DANA", group: "EWALLET", name: "DANA", bp: 150 },
    { code: "OVO", group: "EWALLET", name: "OVO", bp: 150 },
    { code: "GOPAY", group: "EWALLET", name: "GoPay", bp: 200 },
    { code: "SHOPEEPAY", group: "EWALLET", name: "ShopeePay", bp: 200 },
    { code: "VA_BCA", group: "VA", name: "BCA Virtual Account", flat: 4_000 },
    { code: "VA_BNI", group: "VA", name: "BNI Virtual Account", flat: 3_500 },
    { code: "VA_BRI", group: "VA", name: "BRIVA", flat: 3_500 },
    { code: "VA_MANDIRI", group: "VA", name: "Mandiri Virtual Account", flat: 3_500 },
    { code: "ALFAMART", group: "RETAIL", name: "Alfamart", flat: 2_500, min: 20_000 },
    { code: "INDOMARET", group: "RETAIL", name: "Indomaret", flat: 2_500, min: 20_000 },
  ];
  for (const [i, m] of methods.entries()) {
    await db.paymentMethod.upsert({
      where: { code: m.code },
      create: {
        code: m.code,
        group: m.group,
        gateway: "SANDBOX_FAKE",
        nameId: m.name,
        feeFlat: BigInt(m.flat ?? 0),
        feeBp: m.bp ?? 0,
        minAmount: BigInt(m.min ?? 0),
        expiryMinutes: m.group === "VA" || m.group === "RETAIL" ? 24 * 60 : 60,
        sortOrder: i * 10,
      },
      update: {},
    });
  }

  await db.setting.deleteMany({ where: { key: "home.trust" } }).catch(() => {});

  const batch07Settings: Record<string, Prisma.InputJsonValue> = {
    "wallet.topupMin": "10000",
    "wallet.topupMax": "10000000",
    "wallet.csRefundThreshold": "100000",
    "wallet.autoRefundFailed": true,
    "points.earnEnabled": true,
    "points.redeemMaxBp": 5000,
    "points.valueIdr": 1,
    "fraud.newAccountThreshold": "1000000",
    "home.trustMinTransactions": 5,
    "points.expireMonths": 12,
    "reseller.mode": "FEE",
    "reseller.activationFee": "100000",
    "content.homeSeo": {
      id: "Maple TopUp adalah platform top up game dan voucher digital otomatis 24 jam dengan pembayaran lengkap mulai dari QRIS, e-wallet, Virtual Account, gerai retail, hingga Saldo Maple. Nikmati harga khusus Member dan Reseller, perolehan poin setiap transaksi berhasil, serta garansi pengembalian dana otomatis bila pengiriman supplier gagal.",
      en: "Maple TopUp is an automated 24/7 game top-up and digital voucher store supporting QRIS, e-wallets, Virtual Accounts, retail outlets, and Maple Balance. Enjoy automatic Member and Reseller tier pricing, loyalty points on completed orders, and automatic balance refunds on failed deliveries.",
    },
    "content.footer": {
      noteId: "Harga sudah termasuk pajak. Pembayaran diproses oleh mitra resmi.",
      noteEn: "Prices include tax. Payments processed via official partners.",
    },
    "content.contactCs": {
      whatsapp: "6281234567890",
      email: "cs@rusydani.local",
      hoursId: "Setiap hari 08.00–23.00 WIB",
      hoursEn: "Daily 08:00–23:00 WIB",
    },
  };
  for (const [key, value] of Object.entries(batch07Settings)) {
    await db.setting.upsert({ where: { key }, create: { key, value }, update: {} });
  }

  // Batch 08 seed: alias pencarian, halaman statis, FAQ, & promo publik HEMAT10
  const aliasPairs: [string, string][] = [
    ["ml", "arena-legends"],
    ["mlbb", "arena-legends"],
    ["al", "arena-legends"],
    ["sr", "sky-raiders"],
    ["mq", "mythic-quest"],
    ["nd", "neon-drift"],
    ["pk", "pixel-kingdom"],
  ];
  for (const [alias, slug] of aliasPairs) {
    const g = await db.game.findUnique({ where: { slug }, select: { id: true } });
    if (g) {
      await db.searchAlias.upsert({
        where: { alias },
        create: { alias, gameId: g.id },
        update: { gameId: g.id },
      });
    }
  }

  const staticPages = [
    {
      slug: "about",
      titleId: "Tentang Maple TopUp",
      titleEn: "About Maple TopUp",
      bodyId:
        "Maple TopUp menyediakan layanan top up game, voucher digital, dan pengisian saldo dengan pengiriman otomatis 24 jam.\nKami menjaga transparansi harga, keamanan saldo append-only, serta antrean dukungan pelanggan yang jelas.",
      bodyEn:
        "Maple TopUp provides instant 24/7 game top-ups, digital vouchers, and wallet balance services.\nWe focus on transparent pricing, append-only balance security, and reliable customer support.",
      metaDescId: "Informasi profil platform top up Maple TopUp.",
      metaDescEn: "Profile and overview of Maple TopUp top-up store.",
      sortOrder: 10,
    },
    {
      slug: "terms",
      titleId: "Syarat & Ketentuan",
      titleEn: "Terms & Conditions",
      bodyId:
        "Pembeli wajib memastikan User ID, Zone ID, dan server akun sudah benar sebelum konfirmasi bayar.\nPesanan sukses tidak dapat dipindahkan atau dibatalkan.\nPesanan gagal otomatis dikembalikan ke Saldo Maple (untuk pengguna terdaftar) atau melalui refund manual tim Finance.",
      bodyEn:
        "Buyers are responsible for verifying their game User ID, Zone ID, and server before confirming payment.\nCompleted orders cannot be reversed or transferred.\nFailed deliveries for registered users are automatically refunded to Maple Balance.",
      metaDescId: "Syarat dan ketentuan layanan Maple TopUp.",
      metaDescEn: "Terms and conditions of Maple TopUp.",
      sortOrder: 20,
    },
    {
      slug: "privacy",
      titleId: "Kebijakan Privasi",
      titleEn: "Privacy Policy",
      bodyId:
        "Kami hanya mengumpulkan data yang diperlukan untuk memproses top up (ID game, nomor WhatsApp, dan email).\nKata sandi dan token rahasia disimpan terenkripsi dan nomor telepon disamarkan bagi peran yang tidak membutuhkannya.",
      bodyEn:
        "We collect only the details needed to deliver your top-ups (game ID, WhatsApp number, and email).\nPasswords and secret tokens are encrypted and phone numbers are masked for non-privileged roles.",
      metaDescId: "Kebijakan privasi pelanggan Maple TopUp.",
      metaDescEn: "Maple TopUp customer privacy policy.",
      sortOrder: 30,
    },
  ];
  for (const p of staticPages) {
    await db.cmsPage.upsert({
      where: { slug: p.slug },
      create: { ...p, status: "ACTIVE" },
      update: {},
    });
  }

  const faqs = [
    {
      category: "order",
      questionId: "Berapa lama proses top up otomatis?",
      questionEn: "How fast is automatic top-up delivery?",
      answerId:
        "Sebagian besar item otomatis terkirim dalam ±1 menit setelah pembayaran terkonfirmasi.",
      answerEn:
        "Most instant items are delivered within roughly 1 minute after payment confirmation.",
      sortOrder: 10,
    },
    {
      category: "wallet",
      questionId: "Apa keuntungan bayar memakai Saldo Maple?",
      questionEn: "What are the benefits of paying with Maple Balance?",
      answerId:
        "Pembayaran memakai Saldo bebas biaya admin dan pesanan gagal otomatis dikembalikan ke saldo.",
      answerEn:
        "Paying with balance has zero admin fee and failed orders are refunded automatically.",
      sortOrder: 20,
    },
    {
      category: "promo",
      questionId: "Bisakah kode promo digabung dengan poin atau flash sale?",
      questionEn: "Can promo codes be combined with points or flash sales?",
      answerId:
        "Poin bisa digabung dengan promo (maks 50% subtotal bersih). Promo + flash sale bergantung aturan promo.",
      answerEn:
        "Points can combine with promos up to 50% of subtotal. Combining promos with flash sales depends on promo rules.",
      sortOrder: 30,
    },
  ];
  for (const f of faqs) {
    const exists = await db.faq.findFirst({
      where: { questionId: f.questionId },
      select: { id: true },
    });
    if (!exists) {
      await db.faq.create({ data: { ...f, active: true } });
    }
  }

  await db.promoCode.upsert({
    where: { code: "HEMAT10" },
    create: {
      code: "HEMAT10",
      descriptionId: "Diskon 10% hingga Rp 5.000 (min. Rp 15.000)",
      descriptionEn: "10% off up to IDR 5,000 (min. IDR 15,000)",
      type: "PERCENT",
      value: 1000n,
      maxDiscount: 5_000n,
      minSubtotal: 15_000n,
      quotaTotal: 0,
      quotaPerUser: 0,
      isPublic: true,
      allowWithFlashSale: false,
      active: true,
    },
    update: {},
  });

  const NOTIFICATION_TEMPLATES = [
    {
      event: "ORDER_CREATED",
      channel: "WHATSAPP" as const,
      nameId: "Pesanan dibuat (WhatsApp)",
      nameEn: "Order created (WhatsApp)",
      subjectId: "",
      subjectEn: "",
      bodyId:
        "Halo {nickname}, pesanan {invoice} ({game} — {item}) total {total} berhasil dibuat. Selesaikan pembayaran di {payUrl}.",
      bodyEn:
        "Hi {nickname}, order {invoice} ({game} — {item}) totaling {total} has been created. Complete payment at {payUrl}.",
    },
    {
      event: "ORDER_CREATED",
      channel: "EMAIL" as const,
      nameId: "Pesanan dibuat (Email)",
      nameEn: "Order created (Email)",
      subjectId: "Pesanan {invoice} menunggu pembayaran — Maple TopUp",
      subjectEn: "Order {invoice} awaiting payment — Maple TopUp",
      bodyId:
        "Pesanan {invoice} untuk {game} ({item}) senilai {total} sudah dicatat.\nAkun tujuan: {nickname}.\nBuka halaman pembayaran: {payUrl}",
      bodyEn:
        "Order {invoice} for {game} ({item}) totaling {total} has been recorded.\nTarget account: {nickname}.\nOpen payment page: {payUrl}",
    },
    {
      event: "PAYMENT_RECEIVED",
      channel: "WHATSAPP" as const,
      nameId: "Pembayaran diterima (WhatsApp)",
      nameEn: "Payment received (WhatsApp)",
      subjectId: "",
      subjectEn: "",
      bodyId:
        "Pembayaran untuk pesanan {invoice} ({game} — {item}) sebesar {total} telah diterima. Pesanan sedang diproses.",
      bodyEn:
        "Payment for order {invoice} ({game} — {item}) of {total} has been received. Your order is now processing.",
    },
    {
      event: "PAYMENT_RECEIVED",
      channel: "EMAIL" as const,
      nameId: "Pembayaran diterima (Email)",
      nameEn: "Payment received (Email)",
      subjectId: "Pembayaran diterima untuk {invoice}",
      subjectEn: "Payment received for {invoice}",
      bodyId:
        "Pembayaran sebesar {total} untuk pesanan {invoice} ({game} — {item}) berhasil dikonfirmasi.\nPantau status pesanan di {payUrl}",
      bodyEn:
        "Your payment of {total} for order {invoice} ({game} — {item}) is confirmed.\nTrack order progress at {payUrl}",
    },
    {
      event: "PAYMENT_RECEIVED",
      channel: "IN_APP" as const,
      nameId: "Pembayaran diterima (In-App)",
      nameEn: "Payment received (In-App)",
      subjectId: "Pembayaran {invoice} diterima",
      subjectEn: "Payment {invoice} received",
      bodyId: "Pembayaran {total} untuk {game} ({item}) sudah masuk dan sedang diproses.",
      bodyEn: "Payment of {total} for {game} ({item}) is confirmed and processing.",
    },
    {
      event: "ORDER_SUCCESS",
      channel: "WHATSAPP" as const,
      nameId: "Pesanan sukses (WhatsApp)",
      nameEn: "Order completed (WhatsApp)",
      subjectId: "",
      subjectEn: "",
      bodyId:
        "Pesanan {invoice} ({game} — {item}) untuk {nickname} telah BERHASIL dikirim. Ref/Serial: {serial}. Detail: {payUrl}",
      bodyEn:
        "Order {invoice} ({game} — {item}) for {nickname} is COMPLETED. Ref/Serial: {serial}. Details: {payUrl}",
    },
    {
      event: "ORDER_SUCCESS",
      channel: "EMAIL" as const,
      nameId: "Pesanan sukses (Email)",
      nameEn: "Order completed (Email)",
      subjectId: "Pesanan {invoice} selesai — {game}",
      subjectEn: "Order {invoice} completed — {game}",
      bodyId:
        "Item {item} ({game}) untuk {nickname} sudah dikirim.\nRef/Serial: {serial}\nTotal dibayar: {total}\nLihat detail pesanan: {payUrl}",
      bodyEn:
        "Your item {item} ({game}) for {nickname} has been delivered.\nRef/Serial: {serial}\nTotal paid: {total}\nView order details: {payUrl}",
    },
    {
      event: "ORDER_SUCCESS",
      channel: "IN_APP" as const,
      nameId: "Pesanan sukses (In-App)",
      nameEn: "Order completed (In-App)",
      subjectId: "Pesanan {invoice} berhasil",
      subjectEn: "Order {invoice} completed",
      bodyId: "{game} ({item}) sudah dikirim ke {nickname}. SN: {serial}",
      bodyEn: "{game} ({item}) has been delivered to {nickname}. SN: {serial}",
    },
    {
      event: "ORDER_FAILED",
      channel: "WHATSAPP" as const,
      nameId: "Pesanan gagal / refund (WhatsApp)",
      nameEn: "Order failed / refunded (WhatsApp)",
      subjectId: "",
      subjectEn: "",
      bodyId:
        "Pesanan {invoice} ({game} — {item}) tidak dapat diproses ({status}). Cek detail pengembalian di {payUrl}.",
      bodyEn:
        "Order {invoice} ({game} — {item}) could not be fulfilled ({status}). Check refund details at {payUrl}.",
    },
    {
      event: "ORDER_FAILED",
      channel: "EMAIL" as const,
      nameId: "Pesanan gagal / refund (Email)",
      nameEn: "Order failed / refunded (Email)",
      subjectId: "Pembaruan pesanan {invoice} ({status})",
      subjectEn: "Order update for {invoice} ({status})",
      bodyId:
        "Pesanan {invoice} ({game} — {item}) berstatus {status}.\nJika dana sudah dipotong, pengembalian diproses sesuai metode bayar.\nDetail: {payUrl}",
      bodyEn:
        "Order {invoice} ({game} — {item}) status is {status}.\nIf payment was captured, refund is handled according to your payment method.\nDetails: {payUrl}",
    },
    {
      event: "ORDER_FAILED",
      channel: "IN_APP" as const,
      nameId: "Pesanan gagal / refund (In-App)",
      nameEn: "Order failed / refunded (In-App)",
      subjectId: "Pesanan {invoice} {status}",
      subjectEn: "Order {invoice} {status}",
      bodyId:
        "Pesanan {game} ({item}) tidak selesai ({status}). Lihat halaman pesanan untuk detail refund.",
      bodyEn: "Order {game} ({item}) failed ({status}). Open the order page for refund details.",
    },
    {
      event: "MANUAL_UPDATE",
      channel: "WHATSAPP" as const,
      nameId: "Pembaruan antrean manual (WhatsApp)",
      nameEn: "Manual fulfillment update (WhatsApp)",
      subjectId: "",
      subjectEn: "",
      bodyId:
        "Pembaruan pesanan {invoice} ({game} — {item}): status saat ini {status}. Pantau di {payUrl}.",
      bodyEn:
        "Update for order {invoice} ({game} — {item}): current status is {status}. Track at {payUrl}.",
    },
    {
      event: "MANUAL_UPDATE",
      channel: "EMAIL" as const,
      nameId: "Pembaruan antrean manual (Email)",
      nameEn: "Manual fulfillment update (Email)",
      subjectId: "Status pesanan {invoice}: {status}",
      subjectEn: "Order {invoice} status: {status}",
      bodyId:
        "Tim operator memperbarui status pesanan {invoice} ({game} — {item}) menjadi {status}.\nLihat status terbaru di {payUrl}",
      bodyEn:
        "Our operations team updated order {invoice} ({game} — {item}) to {status}.\nView live status at {payUrl}",
    },
    {
      event: "MANUAL_UPDATE",
      channel: "IN_APP" as const,
      nameId: "Pembaruan antrean manual (In-App)",
      nameEn: "Manual fulfillment update (In-App)",
      subjectId: "Pembaruan pesanan {invoice}",
      subjectEn: "Order {invoice} update",
      bodyId: "Status pesanan {game} ({item}) diperbarui menjadi {status}.",
      bodyEn: "Status for {game} ({item}) updated to {status}.",
    },
    {
      event: "PAYMENT_REMINDER",
      channel: "WHATSAPP" as const,
      nameId: "Pengingat kedaluwarsa pembayaran (WhatsApp)",
      nameEn: "Payment expiry reminder (WhatsApp)",
      subjectId: "",
      subjectEn: "",
      bodyId:
        "Pengingat: pembayaran {invoice} ({game} — {item}) sebesar {total} segera kedaluwarsa. Selesaikan di {payUrl}.",
      bodyEn:
        "Reminder: payment for {invoice} ({game} — {item}) totaling {total} expires soon. Complete at {payUrl}.",
    },
    {
      event: "WALLET_MOVEMENT",
      channel: "EMAIL" as const,
      nameId: "Mutasi saldo akun (Email)",
      nameEn: "Wallet balance movement (Email)",
      subjectId: "Mutasi saldo Maple TopUp ({status})",
      subjectEn: "Maple TopUp wallet update ({status})",
      bodyId: "Ada pergerakan saldo ({status}) sebesar {amount}.\nSaldo terbaru: {balance}.",
      bodyEn: "A wallet movement ({status}) of {amount} was recorded.\nCurrent balance: {balance}.",
    },
    {
      event: "WALLET_MOVEMENT",
      channel: "IN_APP" as const,
      nameId: "Mutasi saldo akun (In-App)",
      nameEn: "Wallet balance movement (In-App)",
      subjectId: "Mutasi saldo ({status})",
      subjectEn: "Wallet update ({status})",
      bodyId: "Pergerakan saldo {amount} ({status}). Saldo saat ini {balance}.",
      bodyEn: "Wallet movement of {amount} ({status}). Current balance {balance}.",
    },
    {
      event: "REFUND_UPDATE",
      channel: "WHATSAPP" as const,
      nameId: "Status refund (WhatsApp)",
      nameEn: "Refund status (WhatsApp)",
      subjectId: "",
      subjectEn: "",
      bodyId:
        "Refund pesanan {invoice} ({game} — {item}) sebesar {total}: {status}. {note} Cek statusnya di {payUrl}.",
      bodyEn:
        "Refund for order {invoice} ({game} — {item}), {total}: {status}. {note} Check the status at {payUrl}.",
    },
    {
      event: "REFUND_UPDATE",
      channel: "EMAIL" as const,
      nameId: "Status refund (Email)",
      nameEn: "Refund status (Email)",
      subjectId: "Refund {invoice}: {status}",
      subjectEn: "Refund {invoice}: {status}",
      bodyId:
        "Refund pesanan {invoice} ({game} — {item}) sebesar {total}: {status}.\n{note}\nDetail: {payUrl}",
      bodyEn:
        "Refund for order {invoice} ({game} — {item}), {total}: {status}.\n{note}\nDetails: {payUrl}",
    },
    {
      event: "REFUND_UPDATE",
      channel: "IN_APP" as const,
      nameId: "Status refund (In-App)",
      nameEn: "Refund status (In-App)",
      subjectId: "Refund {invoice}: {status}",
      subjectEn: "Refund {invoice}: {status}",
      bodyId: "Refund {total} untuk {game} ({item}): {status}. {note}",
      bodyEn: "Refund of {total} for {game} ({item}): {status}. {note}",
    },
  ];

  for (const tpl of NOTIFICATION_TEMPLATES) {
    await db.notificationTemplate.upsert({
      where: { event_channel: { event: tpl.event, channel: tpl.channel } },
      update: {
        nameId: tpl.nameId,
        nameEn: tpl.nameEn,
        subjectId: tpl.subjectId,
        subjectEn: tpl.subjectEn,
        bodyId: tpl.bodyId,
        bodyEn: tpl.bodyEn,
      },
      create: tpl,
    });
  }

  // Seed transaksi historis DEMO agar HOME-07, Dashboard CMS 30 hari & Laporan terisi data nyata.
  const demoGames = await db.game.findMany({
    where: { slug: { not: "arena-legends" }, status: "ACTIVE" },
    orderBy: { sortOrder: "asc" },
    include: {
      skus: {
        where: { active: true },
        orderBy: { sortOrder: "asc" },
        take: 1,
        include: {
          prices: { where: { tier: "COMMON" }, take: 1 },
          suppliers: { where: { active: true }, orderBy: { priority: "asc" }, take: 1 },
        },
      },
    },
    take: 6,
  });
  const demoMethods = await db.paymentMethod.findMany({
    where: { active: true, code: { in: ["QRIS", "VA_BCA", "GOPAY", "OVO"] } },
  });
  const fallbackMethod =
    demoMethods[0] ?? (await db.paymentMethod.findFirst({ where: { active: true } }));

  const nowMs = Date.now();
  const demoOffsetsMin = [30, 180, 1440 + 60, 2880, 6 * 1440, 12 * 1440];
  let seededOrders = 0;

  for (let i = 0; i < demoGames.length; i++) {
    const g = demoGames[i]!;
    const sku = g.skus[0];
    const pm = demoMethods[i % Math.max(1, demoMethods.length)] ?? fallbackMethod;
    if (!sku || !pm) continue;

    const idemKey = `seed-demo-order-${i + 1}`;
    const existing = await db.order.findUnique({ where: { idempotencyKey: idemKey } });
    if (existing) {
      seededOrders += 1;
      continue;
    }

    const price = sku.prices[0]?.price ?? 25_000n;
    const cost = sku.suppliers[0]?.costPrice ?? (price * 85n) / 100n;
    const fee = pm.feePaidBy === "BUYER" ? pm.feeFlat : 0n;
    const total = price + fee;
    const paidAt = new Date(nowMs - (demoOffsetsMin[i] ?? 120) * 60_000);
    const completedAt = new Date(paidAt.getTime() + (25 + i * 3) * 1000);
    const invoice = `INV-DEMO-${String(i + 1).padStart(4, "0")}`;

    const ord = await db.order.create({
      data: {
        invoice,
        status: "SUCCESS",
        tier: "COMMON",
        phone: `62812000000${10 + i}`,
        email: `demo-buyer-${i + 1}@rusydani.demo`,
        locale: "id",
        subtotal: price,
        fee,
        total,
        idempotencyKey: idemKey,
        publicTokenHash: `${"a".repeat(62)}${String(i).padStart(2, "0")}`,
        expiresAt: new Date(paidAt.getTime() + 30 * 60_000),
        paidAt,
        completedAt,
        createdAt: new Date(paidAt.getTime() - 20_000),
      },
    });
    const line = await db.orderLine.create({
      data: {
        orderId: ord.id,
        skuId: sku.id,
        gameId: g.id,
        qty: 1,
        unitPrice: price,
        costPrice: cost,
        accountData: { userId: `10000${i + 1}` },
        nickname: `Player${i + 1}`,
        skuNameId: sku.nameId,
        skuNameEn: sku.nameEn,
        gameNameId: g.nameId,
        gameNameEn: g.nameEn,
      },
    });
    await db.payment.create({
      data: {
        orderId: ord.id,
        methodId: pm.id,
        methodCode: pm.code,
        methodGroup: pm.group,
        gateway: pm.gateway,
        gatewayRef: `DEMO-GW-${i + 1}`,
        amount: total,
        paidAmount: total,
        status: "PAID",
        expiresAt: ord.expiresAt,
        paidAt,
      },
    });
    if (sku.deliveryType === "MANUAL") {
      await db.manualTask.create({
        data: {
          orderLineId: line.id,
          status: "DONE",
          slaDueAt: new Date(paidAt.getTime() + sku.manualSlaMinutes * 60_000),
          proofKey: "proofs/demo.png",
          completedAt,
        },
      });
    } else if (sku.suppliers[0]?.supplierId) {
      await db.fulfillment.create({
        data: {
          orderLineId: line.id,
          supplierId: sku.suppliers[0].supplierId,
          attemptRef: `${line.id}-a1`,
          supplierRef: `DEMO-SP-${i + 1}`,
          status: "SUCCESS",
          attempt: 1,
          serial: `SN-DEMO-${String(i + 1).padStart(4, "0")}`,
          startedAt: paidAt,
          finishedAt: completedAt,
        },
      });
    }
    if (i < 2) {
      await db.review.create({
        data: {
          orderId: ord.id,
          gameId: g.id,
          authorMask: i === 0 ? "Ra***a" : "Bu***i",
          rating: 5,
          comment: i === 0 ? "Proses kilat, langsung masuk!" : "Harga bersahabat dan otomatis.",
        },
      });
    }
    seededOrders += 1;
  }

  console.log(
    `Seed DEMO selesai: ${CMS_USERS.length} pengguna CMS, ${GAMES.length} game, ${skuCount} SKU, ${banners.length} banner, ${methods.length} metode bayar, ${NOTIFICATION_TEMPLATES.length} template notifikasi, ${seededOrders} order historis.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
