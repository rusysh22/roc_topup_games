import { isLegacyHash } from "../auth/legacy-password";
import { isTier, TIERS, type Tier } from "../../server/catalog/pricing";

/**
 * Migrasi pengguna dari situs lama (paket 360X, Batch 13) — bagian murni: baca & validasi CSV.
 *
 * Format CSV (UTF-8, baris pertama header, pemisah koma, kutip ganda untuk nilai berkoma):
 *   legacy_id,name,email,phone,balance,points,tier,password_hash
 * - legacy_id  wajib, unik — ID pengguna di situs lama (kunci idempotensi).
 * - email      wajib, unik — dipakai untuk masuk (OTP email / lupa password).
 * - balance    Rupiah bulat, angka saja (mis. 150000). Kosong = 0.
 * - points     bilangan bulat. Kosong = 0.
 * - phone      opsional, digit (62…/08…); disimpan digit E.164 tanpa "+".
 * - tier       opsional: COMMON | RESELLER (D-053). Kosong = COMMON.
 * - password_hash opsional: bcrypt situs lama (`$2y$…`) agar password lama tetap berlaku (D-051).
 * Uang tidak pernah lewat float: dibaca sebagai string digit → BigInt.
 */
export type LegacyTier = Tier;

export type LegacyUserRow = {
  line: number;
  legacyId: string;
  name: string;
  email: string;
  phone: string;
  balance: bigint;
  points: number;
  tier: LegacyTier;
  /** Akun internal toko: pesanannya tidak dihitung omzet (D-054). */
  internal?: boolean;
  /** `null` = tanpa password (masuk lewat OTP email / lupa kata sandi). */
  passwordHash: string | null;
  /** Tanggal daftar di situs lama (hanya dari dump). */
  createdAt?: Date;
};

export type LegacyRowError = { line: number; field: string; message: string };

export const LEGACY_HEADERS = [
  "legacy_id",
  "name",
  "email",
  "phone",
  "balance",
  "points",
  "tier",
  "password_hash",
] as const;

/** Parser CSV RFC 4180 sederhana: kutip ganda, kutip ganda ganda sebagai escape, CRLF/LF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 08xxx → 628xxx; "+62 812-…" → 62812…; kosong tetap kosong. */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-().+]/g, "");
  if (digits === "") return "";
  if (!/^\d+$/.test(digits)) return null;
  const e164 = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return e164.length >= 9 && e164.length <= 15 ? e164 : null;
}

export function validateLegacyCsv(text: string): {
  rows: LegacyUserRow[];
  errors: LegacyRowError[];
} {
  const table = parseCsv(text);
  const errors: LegacyRowError[] = [];
  const rows: LegacyUserRow[] = [];
  if (table.length === 0)
    return { rows, errors: [{ line: 1, field: "file", message: "File kosong" }] };

  const header = table[0]!.map((h) => h.trim().toLowerCase());
  const col = (name: (typeof LEGACY_HEADERS)[number]) => header.indexOf(name);
  for (const required of ["legacy_id", "email"] as const) {
    if (col(required) < 0)
      errors.push({ line: 1, field: required, message: `Kolom "${required}" tidak ada` });
  }
  if (errors.length > 0) return { rows, errors };

  const seenIds = new Set<string>();
  const seenEmails = new Set<string>();

  table.slice(1).forEach((cells, index) => {
    const line = index + 2;
    const get = (name: (typeof LEGACY_HEADERS)[number]) => {
      const i = col(name);
      return i < 0 ? "" : (cells[i] ?? "").trim();
    };
    const fail = (field: string, message: string) => errors.push({ line, field, message });
    const before = errors.length;

    const legacyId = get("legacy_id");
    if (!/^[A-Za-z0-9_.:-]{1,64}$/.test(legacyId))
      fail("legacy_id", "Wajib, maks 64 karakter huruf/angka/_.:-");
    else if (seenIds.has(legacyId)) fail("legacy_id", "Duplikat di file");

    const email = get("email").toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 254) fail("email", "Email tidak valid");
    else if (seenEmails.has(email)) fail("email", "Email duplikat di file");

    const phone = normalizePhone(get("phone"));
    if (phone === null) fail("phone", "Nomor tidak valid");

    const rawBalance = get("balance") || "0";
    if (!/^\d{1,15}$/.test(rawBalance))
      fail("balance", "Saldo harus angka bulat Rupiah tanpa pemisah");

    const rawPoints = get("points") || "0";
    if (!/^\d{1,9}$/.test(rawPoints)) fail("points", "Poin harus bilangan bulat ≥ 0");

    const rawTier = (get("tier") || "COMMON").toUpperCase();
    if (!isTier(rawTier)) fail("tier", `Tier harus salah satu dari ${TIERS.join(", ")}`);

    const passwordHash = get("password_hash") || null;
    if (passwordHash && !isLegacyHash(passwordHash))
      fail("password_hash", "Bukan hash bcrypt yang sah");

    const name = get("name").slice(0, 100) || email.split("@")[0]!;

    if (errors.length === before) {
      seenIds.add(legacyId);
      seenEmails.add(email);
      rows.push({
        line,
        legacyId,
        name,
        email,
        phone: phone ?? "",
        balance: BigInt(rawBalance),
        points: Number.parseInt(rawPoints, 10),
        tier: rawTier as LegacyTier,
        passwordHash,
      });
    }
  });

  return { rows, errors };
}

export function sumLegacy(rows: readonly LegacyUserRow[]): {
  users: number;
  balance: bigint;
  points: number;
} {
  let balance = 0n;
  let points = 0;
  for (const r of rows) {
    balance += r.balance;
    points += r.points;
  }
  return { users: rows.length, balance, points };
}
