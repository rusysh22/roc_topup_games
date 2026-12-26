import { decryptPii, encryptPii, isEncrypted, phoneLookupHash } from "./crypto";

/**
 * Transformasi argumen & hasil query Prisma untuk PII terenkripsi (feedback R12). Dipasang
 * sekali di klien (`server/db.ts`) sehingga kode aplikasi tetap menulis/membaca `phone`
 * polos:
 *
 * - Tulis (`data`, `create`, `update`, bertingkat): `phone` → teks terenkripsi + `phoneHash`;
 *   `recipient` (NotificationLog) → teks terenkripsi.
 * - Filter (`where`, bertingkat termasuk relasi): `phone: "628…"` → `phoneHash: <sidik>`.
 *   Hanya pencarian persis (`equals` / `in` / `notIn` / `not`) — pencarian sebagian pada data
 *   terenkripsi tidak mungkin, jadi dilempar error agar ketahuan saat pengembangan.
 * - Hasil (termasuk relasi ter-include): `phone` / `recipient` terenkripsi dibuka kembali.
 *
 * Hanya model `User` & `Order` yang punya kolom `phone` (+ `phoneHash`), dan hanya
 * `NotificationLog` yang punya `recipient`.
 */

const DATA_KEYS = new Set(["data", "create", "update"]);
const WHERE_KEYS = new Set(["where"]);

type Plain = Record<string, unknown>;

function isPlain(v: unknown): v is Plain {
  if (v === null || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function hashFilter(value: unknown): unknown {
  if (typeof value === "string") return phoneLookupHash(value);
  if (value === null) return value;
  if (isPlain(value)) {
    const out: Plain = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "equals" || k === "not") out[k] = hashFilter(v);
      else if (k === "in" || k === "notIn")
        out[k] = Array.isArray(v)
          ? v.map((x) => (typeof x === "string" ? phoneLookupHash(x) : x))
          : v;
      else
        throw new Error(
          `Filter phone "${k}" tidak didukung: nomor HP terenkripsi (pakai pencarian persis)`,
        );
    }
    return out;
  }
  return value;
}

function encryptValue(value: unknown): { stored: unknown; hash?: unknown } {
  if (typeof value === "string") return { stored: encryptPii(value), hash: phoneLookupHash(value) };
  if (isPlain(value) && typeof value.set === "string")
    return { stored: { set: encryptPii(value.set) }, hash: { set: phoneLookupHash(value.set) } };
  return { stored: value };
}

function walk(node: unknown, mode: "data" | "where" | "none"): unknown {
  if (Array.isArray(node)) return node.map((n) => walk(n, mode));
  if (!isPlain(node)) return node;
  const out: Plain = {};
  for (const [key, value] of Object.entries(node)) {
    if (mode === "data" && key === "phone") {
      const { stored, hash } = encryptValue(value);
      out.phone = stored;
      if (hash !== undefined) out.phoneHash = hash;
      continue;
    }
    if (mode === "data" && key === "recipient") {
      out.recipient = typeof value === "string" ? encryptPii(value) : value;
      continue;
    }
    if (mode === "where" && key === "phone") {
      out.phoneHash = hashFilter(value);
      continue;
    }
    if (mode === "where" && key === "recipient") {
      throw new Error("Filter recipient tidak didukung: penerima notifikasi terenkripsi");
    }
    const next = WHERE_KEYS.has(key) ? "where" : DATA_KEYS.has(key) ? "data" : mode;
    // `select` / `include` / `orderBy` / `_count` dsb. tidak diubah.
    out[key] =
      key === "select" || key === "include" || key === "orderBy" || key === "omit"
        ? walkSelect(value)
        : walk(value, next);
  }
  return out;
}

/** Di dalam `select`/`include`, relasi bisa punya `where` sendiri. */
function walkSelect(node: unknown): unknown {
  if (!isPlain(node)) return node;
  const out: Plain = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === "where") out[k] = walk(v, "where");
    else if (isPlain(v)) out[k] = walkSelect(v);
    else out[k] = v;
  }
  return out;
}

/** Ubah argumen operasi tingkat atas (`findMany`, `create`, `upsert`, `updateMany`, …). */
export function transformPiiArgs(args: unknown): unknown {
  if (!isPlain(args)) return args;
  return walk(args, "none");
}

/** Buka kembali `phone` / `recipient` terenkripsi di hasil (bertingkat). */
export function decryptPiiResult<T>(result: T): T {
  if (Array.isArray(result)) {
    for (let i = 0; i < result.length; i++) result[i] = decryptPiiResult(result[i]);
    return result;
  }
  if (!isPlain(result)) return result;
  const row = result as Plain;
  for (const [k, v] of Object.entries(row)) {
    if ((k === "phone" || k === "recipient") && isEncrypted(v)) row[k] = decryptPii(v);
    else if (v !== null && typeof v === "object") row[k] = decryptPiiResult(v);
  }
  return result;
}
