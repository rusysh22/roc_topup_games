import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";

/**
 * Enkripsi data pribadi saat disimpan (feedback R12): nomor HP pembeli/pengguna dan penerima
 * notifikasi. Format sel: `enc:v1:<iv>.<tag>.<ciphertext>` (base64url, AES-256-GCM, IV acak
 * 12 byte), jadi nilai yang sama menghasilkan teks berbeda tiap kali.
 *
 * Pencarian persis (login pakai nomor, cek nomor dipakai, antifraud, cek transaksi) memakai
 * sidik HMAC-SHA256 terpisah (`phoneHash`) — deterministik, tidak bisa dibalik tanpa kunci.
 *
 * Kunci: `PII_ENCRYPTION_KEY` (32 byte, base64 / hex) — WAJIB di production. Di dev/tes kunci
 * diturunkan dari rahasia dev agar tidak perlu diatur. Kunci enkripsi & kunci sidik diturunkan
 * terpisah lewat HKDF dari satu kunci induk. Kunci TIDAK pernah disimpan di DB atau log.
 */

const PREFIX = "enc:v1:";
const DEV_MASTER = "rd-dev-only-pii-master-key-not-for-production";
const BUILD_PHASE = "phase-production-build";

type Keys = { enc: Buffer; mac: Buffer; seal: Buffer; visitor: Buffer };
let cached: { source: string; keys: Keys } | null = null;

function parseMaster(raw: string): Buffer {
  const v = raw.trim();
  if (/^[0-9a-f]{64}$/i.test(v)) return Buffer.from(v, "hex");
  const b = Buffer.from(v, "base64");
  if (b.length >= 32) return b;
  throw new Error("PII_ENCRYPTION_KEY harus 32 byte (64 hex atau base64)");
}

function keys(env: NodeJS.ProcessEnv = process.env): Keys {
  const raw = env.PII_ENCRYPTION_KEY ?? "";
  if (cached && cached.source === raw) return cached.keys;
  let master: Buffer;
  if (raw) master = parseMaster(raw);
  else if (env.NODE_ENV === "production" && env.NEXT_PHASE !== BUILD_PHASE)
    throw new Error("PII_ENCRYPTION_KEY wajib diisi di production (32 byte acak)");
  else master = Buffer.from(DEV_MASTER);
  const derive = (info: string) =>
    Buffer.from(hkdfSync("sha256", master, Buffer.alloc(0), info, 32));
  const k = {
    enc: derive("maple-pii-enc-v1"),
    mac: derive("maple-pii-mac-v1"),
    seal: derive("maple-integrity-v1"),
    visitor: derive("maple-visitor-v1"),
  };
  cached = { source: raw, keys: k };
  return k;
}

export function isEncrypted(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(PREFIX);
}

/** Enkripsi teks. Kosong tetap kosong (kolom opsional); yang sudah terenkripsi tidak diulang. */
export function encryptPii(plain: string): string {
  if (!plain || isEncrypted(plain)) return plain;
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keys().enc, iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  const tag = c.getAuthTag();
  return `${PREFIX}${iv.toString("base64url")}.${tag.toString("base64url")}.${ct.toString("base64url")}`;
}

/** Buka teks terenkripsi; nilai lama yang masih polos dikembalikan apa adanya. */
export function decryptPii(value: string): string {
  if (!isEncrypted(value)) return value;
  const [ivB, tagB, ctB] = value.slice(PREFIX.length).split(".");
  if (!ivB || !tagB || ctB === undefined) throw new Error("format PII terenkripsi rusak");
  const d = createDecipheriv("aes-256-gcm", keys().enc, Buffer.from(ivB, "base64url"));
  d.setAuthTag(Buffer.from(tagB, "base64url"));
  return Buffer.concat([d.update(Buffer.from(ctB, "base64url")), d.final()]).toString("utf8");
}

/** Sidik pencarian nomor HP (digit E.164 ternormalisasi). Kosong → kosong. */
export function phoneLookupHash(phone: string): string {
  const v = phone.trim();
  if (!v) return "";
  return createHmac("sha256", keys().mac).update(`phone:${v}`).digest("hex");
}

/**
 * Segel keutuhan data (D-076). Kuncinya hanya ada di server aplikasi, jadi orang yang bisa
 * mengubah isi database tetap tidak bisa membuat segel yang cocok.
 */
export function sealMac(data: string): string {
  return createHmac("sha256", keys().seal).update(data).digest("hex");
}

/** Sidik pengunjung harian untuk analitik: tidak bisa dibalik menjadi IP (D-077). */
export function visitorMac(data: string): string {
  return createHmac("sha256", keys().visitor).update(data).digest("base64url").slice(0, 22);
}

/** Untuk tes: lupakan kunci tersimpan (mis. setelah mengubah env). */
export function resetPiiKeysForTest(): void {
  cached = null;
}
