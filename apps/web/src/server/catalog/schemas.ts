import { z } from "zod";

import { ICON_PRESETS } from "@/lib/item-icons";
import { ROUND_OPTIONS, TIERS } from "./pricing";

/**
 * Skema validasi input CMS katalog. Pesan error = KODE (`required`, `slug`, …) yang
 * diterjemahkan UI lewat `cms.errors.*` — tidak ada teks teknis ke pengguna.
 */

const str = (max: number) => z.string().trim().max(max, "tooLong");
/** Field teks opsional: kunci yang tidak dikirim = string kosong (bukan error `required`). */
const text = (max: number) => z.preprocess((v) => v ?? "", str(max));
const requiredText = (max: number) => z.preprocess((v) => v ?? "", str(max).min(1, "required"));
const int = (min: number, max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.replace(/[.,\s]/g, "") : v),
    z.coerce.number({ error: "number" }).int("number").min(min, "range").max(max, "range"),
  );
const bool = z.preprocess(
  (v) => v === true || v === "on" || v === "true" || v === "1",
  z.boolean(),
);
const optionalId = z.preprocess(
  (v) => (v === "" || v === undefined ? null : v),
  z.string().nullable(),
);

export const slug = z
  .string()
  .trim()
  .min(1, "required")
  .max(60, "tooLong")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug");

/** Rupiah dari input berpemisah ribuan ("23.500" / "23,500" / "23500") → bigint. */
export const money = z.preprocess(
  (v) =>
    typeof v === "string" ? v.replace(/[.,\s]/g, "") : typeof v === "bigint" ? v.toString() : v,
  z
    .string()
    .regex(/^\d{1,15}$/, "money")
    .transform((s) => BigInt(s)),
);

export const publishStatus = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);
export const deliveryType = z.enum(["AUTO", "MANUAL"]);

export const categoryInput = z.object({
  slug,
  nameId: requiredText(60),
  nameEn: text(60),
  pointRateBp: int(0, 1000).default(100),
  sortOrder: int(0, 9999).default(0),
  active: bool,
  // Pop up info saat membuka halaman top up game di kategori ini (feedback klien, Batch 12B).
  noticeActive: bool,
  noticeTitleId: text(80),
  noticeTitleEn: text(80),
  noticeId: text(1200),
  noticeEn: text(1200),
});
export type CategoryInput = z.infer<typeof categoryInput>;

const fieldKey = z
  .string()
  .trim()
  .min(1, "required")
  .max(32, "tooLong")
  .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "fieldKey");

const regexSource = text(200).refine((src) => {
  if (!src) return true;
  try {
    new RegExp(src);
    return true;
  } catch {
    return false;
  }
}, "regex");

export const accountFieldInput = z.object({
  key: fieldKey,
  labelId: requiredText(40),
  labelEn: text(40),
  type: z.enum(["text", "number", "select"]),
  regex: regexSource.default(""),
  placeholder: text(60).default(""),
  /** Hanya untuk `select`: opsi dipisah koma, mis. "Asia,America,Europe". */
  options: text(400).default(""),
});

export const accountSchemaInput = z.object({
  name: requiredText(60),
  fields: z
    .array(accountFieldInput)
    .min(1, "fieldsMin")
    .max(5, "fieldsMax")
    .refine((rows) => new Set(rows.map((r) => r.key)).size === rows.length, "fieldsUnique")
    .refine((rows) => rows.every((r) => r.type !== "select" || r.options.trim() !== ""), "options"),
});
export type AccountSchemaInput = z.infer<typeof accountSchemaInput>;
export type AccountField = z.infer<typeof accountFieldInput>;

export const gameInput = z.object({
  slug,
  nameId: requiredText(80),
  nameEn: text(80),
  publisher: text(80),
  categoryId: z.string().min(1, "required"),
  accountSchemaId: optionalId,
  deliveryType,
  supportsIdCheck: bool,
  /** Data login dikirim lewat WhatsApp admin (D-055); password tidak pernah disimpan. */
  loginViaWhatsapp: bool,
  region: text(20),
  regionGroup: z
    .string()
    .trim()
    .toLowerCase()
    .max(40, "tooLong")
    .regex(/^[a-z0-9-]*$/, "slug")
    .default(""),
  initials: text(3),
  termsId: text(5000),
  termsEn: text(5000),
  howToId: text(5000),
  howToEn: text(5000),
  status: publishStatus,
  sortOrder: int(0, 9999).default(0),
});
export type GameInput = z.infer<typeof gameInput>;

export const skuGroupInput = z.object({
  gameId: z.string().min(1, "required"),
  nameId: requiredText(60),
  nameEn: text(60),
  sortOrder: int(0, 9999).default(0),
  // Pop up saat kategori dipilih pembeli (feedback klien Maple, D-041).
  noticeActive: bool,
  noticeTitleId: text(80),
  noticeTitleEn: text(80),
  noticeId: text(1200),
  noticeEn: text(1200),
  // Ikon nominal (D-046): "" = berlian bawaan.
  iconPreset: z.enum(["", ...ICON_PRESETS]).default(""),
});
export type SkuGroupInput = z.infer<typeof skuGroupInput>;

export const tierInput = z.object({
  tier: z.enum(TIERS),
  price: money,
  markupBp: int(0, 100_000).default(0),
  markupFlat: money.default(0n),
});

export const skuInput = z.object({
  code: z
    .string()
    .trim()
    .min(1, "required")
    .max(40, "tooLong")
    .regex(/^[A-Z0-9][A-Z0-9_-]*$/, "skuCode"),
  gameId: z.string().min(1, "required"),
  groupId: optionalId,
  nameId: requiredText(80),
  nameEn: text(80),
  baseQty: int(0, 10_000_000).default(0),
  bonusQty: int(0, 10_000_000).default(0),
  deliveryType,
  bestSeller: bool,
  // Tag kartu kustom (D-046), mis. "Hemat".
  tagId: text(20).default(""),
  tagEn: text(20).default(""),
  active: bool,
  /** Maks beli per akun & per ID game tiap minggu; 0 = tanpa batas (D-056). */
  weeklyLimit: int(0, 99).default(0),
  /** Promo yang sengaja di bawah modal: guard rugi dilewati. */
  allowBelowCost: bool,
  pricingMode: z.enum(["MANUAL", "MARKUP"]),
  roundTo: z.coerce
    .number()
    .refine((n) => (ROUND_OPTIONS as readonly number[]).includes(n), "range"),
  sortOrder: int(0, 9999).default(0),
  /** Supplier utama + modal. Kosong = belum dipetakan (mode MARKUP tidak bisa dipakai). */
  supplierId: optionalId,
  supplierCode: text(60).default(""),
  costPrice: z.preprocess((v) => (v === "" || v === undefined ? null : v), money.nullable()),
  tiers: z.array(tierInput).length(TIERS.length, "tiers"),
});
export type SkuInput = z.infer<typeof skuInput>;

export const bannerInput = z
  .object({
    tagId: text(40),
    tagEn: text(40),
    titleId: requiredText(60),
    accentId: text(30),
    afterId: text(60),
    titleEn: text(60),
    accentEn: text(30),
    afterEn: text(60),
    ctaId: text(30),
    ctaEn: text(30),
    href: z
      .string()
      .trim()
      .max(200, "tooLong")
      .regex(/^\/(?!\/)[a-z0-9\-/]*$/, "href")
      .default("/"),
    big: text(8),
    status: publishStatus,
    startsAt: z.preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.coerce.date({ error: "date" }).nullable(),
    ),
    endsAt: z.preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.coerce.date({ error: "date" }).nullable(),
    ),
    sortOrder: int(0, 9999).default(0),
  })
  .refine((b) => !b.startsAt || !b.endsAt || b.endsAt > b.startsAt, {
    path: ["endsAt"],
    message: "dateOrder",
  });
export type BannerInput = z.infer<typeof bannerInput>;

/** Artikel / berita & event game (Batch 12B). `publishedAt` kosong = sekarang. */
export const articleInput = z.object({
  slug,
  tag: text(24),
  titleId: requiredText(120),
  titleEn: text(120),
  excerptId: text(240),
  excerptEn: text(240),
  bodyId: text(20000),
  bodyEn: text(20000),
  gameId: optionalId,
  status: publishStatus,
  publishedAt: z.preprocess(
    (v) => (v === "" || v == null ? new Date() : v),
    z.coerce.date({ error: "date" }),
  ),
});
export type ArticleInput = z.infer<typeof articleInput>;

/** Map issue Zod → `{ "field.path": "kode" }` (kode pertama per field). */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (out[key]) continue;
    const msg = issue.message;
    out[key] = /^[a-zA-Z]+$/.test(msg)
      ? msg
      : issue.code === "invalid_type"
        ? "required"
        : "invalid";
  }
  return out;
}
