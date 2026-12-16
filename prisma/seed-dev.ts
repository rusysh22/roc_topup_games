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
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient, type Prisma } from "../apps/web/src/generated/prisma/client";
import {
  base32,
  DEV_CMS_PASSWORD,
  DEV_CMS_TOTP_SECRET,
  devCredentials,
} from "../apps/web/src/lib/auth/dev-credentials";
import { resolveTierPrices, TIERS, type Tier } from "../apps/web/src/server/catalog/pricing";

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
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url, max: 1 }, schema ? { schema } : undefined),
});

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
const MARKUP_BP: Record<Tier, number> = { PUBLIC: 800, MEMBER: 600, RESELLER: 300 };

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
      `  2FA (tambahkan ke aplikasi autentikator): otpauth://totp/Rusydani%20Diamond?secret=${base32(totpSecret)}&issuer=Rusydani%20Diamond`,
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
      update: {},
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
      await db.banner.create({ data: { ...b, status: "ACTIVE", sortOrder: i * 10 } });
    }
  }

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

  // Angka kepercayaan DEMO — production wajib diisi angka nyata lewat CMS (Batch 10) atau dikosongkan.
  await db.setting.upsert({
    where: { key: "home.trust" },
    create: {
      key: "home.trust",
      value: {
        transactions: 12_480,
        avgDeliverySeconds: 38,
        ratingX10: 49,
        reviews: 1_204,
        paymentMethods: 12,
      },
    },
    update: {},
  });

  console.log(
    `Seed DEMO selesai: ${CMS_USERS.length} pengguna CMS, ${GAMES.length} game, ${skuCount} SKU, ${banners.length} banner, ${methods.length} metode bayar.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
