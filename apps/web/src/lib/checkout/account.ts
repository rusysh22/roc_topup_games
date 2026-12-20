/**
 * Validasi data akun & kontak checkout (02 CHK-01/02/16). Fungsi murni — aturan yang sama
 * dipakai klien (saat blur) dan server (sebelum cek ID / buat order).
 */

export type AccountFieldRule = {
  key: string;
  type: "text" | "number" | "select";
  /** Sumber regex dari CMS; "" = hanya wajib diisi. */
  regex: string;
  options: string[];
};

export type FieldError = "required" | "format" | "option" | "tooLong";

export const ACCOUNT_VALUE_MAX = 64;

export function validateField(rule: AccountFieldRule, raw: string): FieldError | null {
  const value = raw.trim();
  if (value === "") return "required";
  if (value.length > ACCOUNT_VALUE_MAX) return "tooLong";
  if (rule.type === "select") return rule.options.includes(value) ? null : "option";
  if (rule.regex) {
    let re: RegExp;
    try {
      re = new RegExp(rule.regex);
    } catch {
      // Regex rusak di CMS tidak boleh memblokir pembeli; CMS sudah menolak saat simpan.
      return null;
    }
    if (!re.test(value)) return "format";
  } else if (rule.type === "number" && !/^\d+$/.test(value)) {
    return "format";
  }
  return null;
}

/**
 * Validasi seluruh data akun terhadap skema. Kunci di luar skema dibuang; hasil `values` sudah
 * di-trim. Skema kosong (game tanpa data akun) → selalu valid.
 */
export function validateAccount(
  rules: readonly AccountFieldRule[],
  input: Record<string, unknown>,
): { ok: boolean; values: Record<string, string>; errors: Record<string, FieldError> } {
  const values: Record<string, string> = {};
  const errors: Record<string, FieldError> = {};
  for (const rule of rules) {
    const raw = typeof input[rule.key] === "string" ? (input[rule.key] as string) : "";
    values[rule.key] = raw.trim();
    const err = validateField(rule, raw);
    if (err) errors[rule.key] = err;
  }
  return { ok: Object.keys(errors).length === 0, values, errors };
}

/**
 * Normalisasi nomor WhatsApp Indonesia ke `62…` (CHK-16). Terima "0812…", "62812…", "+62 812…",
 * "812…" dengan spasi/titik/strip. Hasil null bila bukan nomor seluler Indonesia yang masuk
 * akal (awalan 8, total 10–13 digit setelah 62).
 */
export function normalizeWhatsApp(raw: string): string | null {
  let digits = raw.replace(/[\s.\-()]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith("62")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^8\d{8,11}$/.test(digits)) return null;
  return `62${digits}`;
}

/** Kode negara WhatsApp di checkout (+62 default). Urutan = urutan di pemilih. */
export const COUNTRY_CODES = [
  { code: "62", iso: "ID" },
  { code: "60", iso: "MY" },
  { code: "65", iso: "SG" },
  { code: "63", iso: "PH" },
  { code: "66", iso: "TH" },
  { code: "84", iso: "VN" },
  { code: "673", iso: "BN" },
  { code: "670", iso: "TL" },
  { code: "61", iso: "AU" },
  { code: "81", iso: "JP" },
  { code: "82", iso: "KR" },
  { code: "852", iso: "HK" },
  { code: "886", iso: "TW" },
  { code: "966", iso: "SA" },
  { code: "971", iso: "AE" },
  { code: "44", iso: "GB" },
  { code: "1", iso: "US" },
] as const;

/**
 * Nomor WhatsApp internasional → digit E.164 tanpa "+", atau null bila tidak valid.
 * +62 memakai aturan Indonesia (`normalizeWhatsApp`); negara lain: 0 di depan dibuang,
 * total 8–15 digit. Kode negara yang ikut diketik ("+60…", "60…") tidak digandakan.
 */
export function normalizePhoneIntl(countryCode: string, raw: string): string | null {
  if (countryCode === "62") return normalizeWhatsApp(raw);
  let digits = raw.replace(/[\s.\-()]/g, "");
  const hadPlus = digits.startsWith("+");
  if (hadPlus) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;
  if (hadPlus || digits.startsWith(countryCode)) {
    if (!digits.startsWith(countryCode)) return null;
    digits = digits.slice(countryCode.length);
  }
  digits = digits.replace(/^0+/, "");
  const full = `${countryCode}${digits}`;
  return /^[1-9]\d{7,14}$/.test(full) && digits.length >= 6 ? full : null;
}

/** Kode negara dari nomor tersimpan (digit E.164), default 62. */
export function countryCodeOf(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const match = [...COUNTRY_CODES]
    .sort((a, b) => b.code.length - a.code.length)
    .find((c) => digits.startsWith(c.code));
  return match?.code ?? "62";
}

/** Email opsional: kosong = valid; selain itu format sederhana. */
export function isValidEmail(raw: string): boolean {
  const v = raw.trim();
  return v === "" || (v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
}
