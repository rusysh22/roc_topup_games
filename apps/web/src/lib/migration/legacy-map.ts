import { normalizePhone, type LegacyUserRow } from "./legacy-csv";
import type { LegacyRow } from "./legacy-dump";
import { isLegacyHash } from "../auth/legacy-password";

/**
 * Pemetaan murni data MapleCGG lama → bentuk sistem baru (D-049, D-050). Tanpa akses DB.
 */

/** D-054: Maple.CGG (5) & BOT COMBO (20). Saldo & poin mulai dari 0, riwayat ikut, bukan omzet. */
export const INTERNAL_USERS: ReadonlySet<string> = new Set(["5", "20"]);
/**
 * D-056: promo yang sengaja di bawah modal, dibatasi per akun & per ID game tiap minggu
 * (pengganti `filter_layanan` + tabel `block` di situs lama).
 */
export const PROMO_WEEKLY_LIMIT: ReadonlyMap<string, number> = new Map([["1157", 1]]);
/** `jenis.id` kategori "Login": data login dikirim lewat WhatsApp, tidak disimpan (D-055). */
export const LOGIN_JENIS = "3";

export const text = (v: string | null | undefined): string => (v ?? "").trim();

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  "#039": "'",
  nbsp: " ",
};
export const decodeEntities = (s: string): string =>
  s.replace(/&(#?\w+);/g, (m, name: string) => ENTITIES[name] ?? m);

/** Nama tampil: buka entitas HTML, buang emoji & spasi ganda. */
export const cleanName = (v: string | null | undefined): string =>
  decodeEntities(text(v))
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

/** HTML panduan lama → teks polos (gaya & skrip dibuang). */
export function htmlToText(html: string | null | undefined): string {
  return decodeEntities(
    text(html)
      .replace(/<(style|script)\b[\s\S]*?<\/\1\s*>/gi, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<(br|hr|\/p|\/div|\/tr|\/li|\/h\d)\b[^>]*>/gi, "\n")
      .replace(/<[^>]*>/g, " "),
  )
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

export const slugify = (name: string): string =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/, "");

/** "99901.50" → 99902n (setengah ke atas). Dibaca sebagai teks, tidak lewat float. */
export function toRupiah(raw: string | null | undefined): bigint | null {
  const m = /^(-?)(\d{1,15})(?:\.(\d+))?$/.exec(text(raw));
  if (!m) return null;
  const abs = BigInt(m[2]!) + (m[3] && m[3][0]! >= "5" ? 1n : 0n);
  return m[1] ? -abs : abs;
}

/** Waktu situs lama = WIB tanpa zona. */
export function parseWib(raw: string | null | undefined): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(text(raw));
  if (!m) return null;
  const d = new Date(`${m[1]}T${m[2]}+07:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

// ------------------------------------------------------------ Skema akun game

export type LegacyField = {
  key: string;
  labelId: string;
  labelEn: string;
  type: "text" | "number" | "select";
  regex: string;
  placeholder: string;
  options: string;
};
export type LegacyForm = { fields: LegacyField[]; credential: boolean };

const CREDENTIAL_RE = /pass|sandi|email|backup|secret|login|hoyoverse/i;

type RawField = {
  name?: unknown;
  type?: unknown;
  subtype?: unknown;
  placeholder?: unknown;
  options?: unknown;
};

/** `tipe_form.fields` → AccountSchema. `credential` = formulir meminta kata sandi/email akun. */
export function mapForm(raw: string | null | undefined): LegacyForm | null {
  let list: unknown;
  try {
    list = JSON.parse(text(raw));
  } catch {
    return null;
  }
  if (!Array.isArray(list) || list.length === 0) return null;
  const fields: LegacyField[] = [];
  let credential = false;
  for (const [i, f] of (list as RawField[]).entries()) {
    const label = cleanName(String(f.placeholder ?? ""));
    if (CREDENTIAL_RE.test(label)) credential = true;
    const type = f.type === "select" ? "select" : f.subtype === "number" ? "number" : "text";
    const options = Array.isArray(f.options)
      ? (f.options as { value?: unknown }[]).map((o) => String(o.value ?? "").trim())
      : [];
    const short = label
      .split("|")[0]!
      .replace(/^(pilih|masukkan)\s+/i, "")
      .trim();
    fields.push({
      key: i === 0 ? "userId" : type === "select" ? `server${i > 1 ? i : ""}` : `field${i + 1}`,
      labelId: (short || "ID").slice(0, 40),
      labelEn: "",
      type,
      regex: type === "number" ? "^\\d{3,20}$" : "",
      placeholder: type === "select" ? "" : label.slice(0, 60),
      options: options.filter(Boolean).join(","),
    });
  }
  return { fields, credential };
}

/**
 * `pesanan.data` ("123|456") → data akun yang AMAN disimpan. Kata sandi akun game tidak boleh
 * masuk sistem baru (04 DON'T), jadi hanya nilai yang pasti bukan kata sandi yang diambil:
 * - formulir login / tanpa formulir → kosong;
 * - kolom pertama (ID / username), tanpa "@" dan spasi;
 * - kolom berikutnya hanya bila angka pada kolom angka, atau sama persis dengan opsi pilihan.
 */
export function safeAccountData(
  raw: string | null | undefined,
  form: LegacyForm | null,
): Record<string, string> {
  if (!form || form.credential) return {};
  const parts = text(raw).split("|");
  // Bagian lebih banyak dari kolom = bentuk formulir lama yang tidak dikenal → jangan ditebak.
  if (parts.length > form.fields.length) return {};
  const out: Record<string, string> = {};
  for (const [i, part] of parts.entries()) {
    const field = form.fields[i]!;
    const value = part.trim();
    const ok =
      field.type === "number"
        ? /^\d{2,20}$/.test(value)
        : field.type === "select"
          ? field.options.split(",").includes(value)
          : i === 0 && /^[^\s@:|]{2,40}$/.test(value);
    if (ok) out[field.key] = value;
    else if (i === 0) return {};
  }
  return out;
}

// ------------------------------------------------------------ Produk

export type LegacyPrices = Record<"COMMON" | "RESELLER", bigint>;

export type MappedSku = {
  prices: LegacyPrices;
  cost: bigint;
  active: boolean;
  /** > 0 = promo dengan batas beli mingguan, boleh di bawah modal. */
  weeklyLimit: number;
  /** Kosong bila sehat. */
  problem: "" | "PRICE" | "TIER_ORDER" | "BELOW_COST";
};

/** Harga Silver & Gold lama tidak dipakai lagi: tinggal member → Common, pro → Reseller (D-053). */
export function mapSku(row: LegacyRow): MappedSku {
  const price = (raw: string | null | undefined) => {
    const m = toRupiah(raw);
    return m !== null && m > 0n ? m : 0n;
  };
  const cost = price(row.harga_asli);
  const common = price(row.harga);
  const reseller = price(row.harga_pro);
  const weeklyLimit = PROMO_WEEKLY_LIMIT.get(text(row.id)) ?? 0;
  const problem =
    common === 0n || reseller === 0n || cost === 0n
      ? "PRICE"
      : common < reseller
        ? "TIER_ORDER"
        : reseller < cost && weeklyLimit === 0
          ? "BELOW_COST"
          : "";
  return {
    prices: { COMMON: common, RESELLER: reseller },
    weeklyLimit,
    cost,
    active: text(row.status) === "1" && problem === "",
    problem,
  };
}

// ------------------------------------------------------------ Pengguna

const LEVEL_TIER = {
  member: "COMMON",
  admin: "COMMON",
  silver: "COMMON",
  gold: "RESELLER",
  pro: "RESELLER",
};

export type MappedUsers = {
  rows: LegacyUserRow[];
  errors: { legacyId: string; field: string }[];
  /** Nomor lama tidak sah → dikosongkan, akun tetap ikut. */
  phonesCleared: number;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function mapUsers(users: readonly LegacyRow[], excluded: ReadonlySet<string>): MappedUsers {
  const rows: LegacyUserRow[] = [];
  const errors: MappedUsers["errors"] = [];
  const emails = new Set<string>();
  let phonesCleared = 0;
  for (const [i, u] of users.entries()) {
    const legacyId = text(u.id);
    if (excluded.has(legacyId)) continue;
    const internal = INTERNAL_USERS.has(legacyId);
    const oldEmail = text(u.email).toLowerCase();
    // BOT COMBO tidak punya email di situs lama. Akun internal tetap harus ikut (riwayatnya
    // menempel di sana), jadi diberi alamat `.invalid` (tidak pernah terkirim) & tanpa password.
    const placeholder = internal && !EMAIL_RE.test(oldEmail);
    const email = placeholder ? `internal-${legacyId}@legacy.invalid` : oldEmail;
    const balance = toRupiah(u.saldo);
    const points = toRupiah(u.poin);
    const tier = LEVEL_TIER[text(u.level).toLowerCase() as keyof typeof LEVEL_TIER];
    const bad = !EMAIL_RE.test(email)
      ? "email"
      : emails.has(email)
        ? "email duplikat"
        : balance === null || balance < 0n
          ? "saldo"
          : points === null || points < 0n || points > 999_999_999n
            ? "poin"
            : !tier
              ? "level"
              : "";
    if (bad) {
      errors.push({ legacyId, field: bad });
      continue;
    }
    emails.add(email);
    const phone = normalizePhone(text(u.ponsel));
    if (phone === null) phonesCleared++;
    const hash = text(u.password);
    rows.push({
      line: i + 1,
      legacyId,
      name: cleanName(u.nama).slice(0, 100) || email.split("@")[0]!,
      email,
      phone: phone ?? "",
      balance: internal ? 0n : balance!,
      points: internal ? 0 : Number(points),
      internal,
      tier: tier as LegacyUserRow["tier"],
      passwordHash: !placeholder && isLegacyHash(hash) ? hash : null,
      createdAt: parseWib(u.tanggal) ?? undefined,
    });
  }
  return { rows, errors, phonesCleared };
}

// ------------------------------------------------------------ Pesanan

export type OrderSkip =
  | "EXCLUDED_USER"
  /** Isi saldo / tukar poin / upgrade: bukan pesanan produk (kategori 0). */
  | "NOT_PRODUCT"
  /** Belum selesai di situs lama: diimpor ulang setelah final. */
  | "IN_PROGRESS"
  | "INVALID";

export type MappedOrder = {
  legacyId: string;
  invoice: string;
  /** `null` = tamu. */
  legacyUserId: string | null;
  /** Milik akun internal toko: masuk riwayat, bukan omzet. */
  internal: boolean;
  legacyGameId: string;
  legacySkuId: string;
  gameName: string;
  skuName: string;
  status: "SUCCESS" | "REFUNDED" | "CANCELLED";
  total: bigint;
  cost: bigint;
  phone: string;
  methodId: string;
  createdAt: Date;
};

const DAY_MS = 86_400_000;

/** `asOf` = waktu pesanan terakhir di dump; menentukan pesanan belum dibayar yang sudah basi. */
export function mapOrder(
  row: LegacyRow,
  ctx: { excluded: ReadonlySet<string>; asOf: Date },
): MappedOrder | OrderSkip {
  const legacyUserId = text(row.id_user);
  if (ctx.excluded.has(legacyUserId)) return "EXCLUDED_USER";
  if (text(row.id_kategori) === "0") return "NOT_PRODUCT";

  const createdAt = parseWib(row.tanggal);
  const total = toRupiah(row.harga);
  const invoice = text(row.invoice);
  if (!createdAt || total === null || total < 0n || !/^[A-Z0-9-]{4,64}$/.test(invoice))
    return "INVALID";

  const legacyStatus = text(row.status);
  let status: MappedOrder["status"];
  if (legacyStatus === "success") status = "SUCCESS";
  else if (legacyStatus === "refund") status = "REFUNDED";
  else if (legacyStatus === "cancel") status = "CANCELLED";
  else if (legacyStatus === "pending" || legacyStatus === "not_paid") {
    if (ctx.asOf.getTime() - createdAt.getTime() < DAY_MS) return "IN_PROGRESS";
    status = "CANCELLED";
  } else if (legacyStatus === "paid" || legacyStatus === "processing") return "IN_PROGRESS";
  else return "INVALID";

  const cost = total - (toRupiah(row.keuntungan) ?? 0n);
  return {
    legacyId: text(row.id),
    invoice,
    legacyUserId: legacyUserId === "0" || legacyUserId === "" ? null : legacyUserId,
    internal: INTERNAL_USERS.has(legacyUserId),
    legacyGameId: text(row.id_kategori),
    legacySkuId: text(row.id_layanan),
    gameName: cleanName(row.nama_kategori).slice(0, 120) || "–",
    skuName: cleanName(row.nama_layanan).slice(0, 160) || "–",
    status,
    total,
    cost: cost > 0n ? cost : 0n,
    phone: normalizePhone(text(row.kontak)) ?? "",
    methodId: text(row.metode_pembayaran),
    createdAt,
  };
}
