import { maskPhone } from "./orders/rules";
import { decryptPii, encryptPii } from "./pii/crypto";

/** Nomor HP di snapshot audit disimpan terenkripsi, sama seperti di tabel asalnya (R12). */
const ENCRYPTED = new Set(["phone", "recipient"]);
const EMAIL = new Set(["email"]);

function maskEmail(value: string): string {
  const at = value.indexOf("@");
  return at > 0 ? `${value.slice(0, Math.min(2, at))}•••${value.slice(at)}` : "•••";
}

function maskValue(value: string): string {
  return value.includes("@") ? maskEmail(value) : maskPhone(value);
}

function walk(node: unknown, visit: (key: string, value: string) => string): unknown {
  if (Array.isArray(node)) return node.map((n) => walk(n, visit));
  if (node === null || typeof node !== "object") return node;
  return Object.fromEntries(
    Object.entries(node).map(([k, v]) => [k, typeof v === "string" ? visit(k, v) : walk(v, visit)]),
  );
}

export function sealAuditData(data: unknown): unknown {
  return walk(data, (k, v) => (ENCRYPTED.has(k) && v ? encryptPii(v) : v));
}

/** Buka snapshot untuk dibaca. Tanpa `full`, kontak pelanggan disamarkan. */
export function openAuditData(data: unknown, entity: string, full: boolean): unknown {
  // Daftar hitam menyimpan nomor/email yang diblokir di kolom `value`.
  const blocked = entity === "BlacklistEntry";
  return walk(data, (k, v) => {
    const plain = ENCRYPTED.has(k) ? decryptPii(v) : v;
    if (full || !plain) return plain;
    if (ENCRYPTED.has(k)) return maskPhone(plain);
    if (EMAIL.has(k)) return maskEmail(plain);
    return blocked && k === "value" ? maskValue(plain) : plain;
  });
}
