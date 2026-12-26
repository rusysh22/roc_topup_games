import { COUNTRY_CODES } from "./checkout/account";

/**
 * Input nomor HP "pintar" (feedback klien R8): menerima ketikan/tempelan apa pun
 * ("+62 812-3456-7890", "0812 3456 7890", "62812…", "(0812) 345…"), mendeteksi kode
 * negara dari awalan "+"/"00", lalu menampilkan nomor lokal berpemisah strip.
 * Validasi tetap di `normalizePhoneIntl` (yang juga membuang strip/spasi).
 */

const BY_LENGTH = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);
const MAX_LOCAL = 14;

function detectCode(digits: string): string | null {
  return BY_LENGTH.find((c) => digits.startsWith(c.code))?.code ?? null;
}

/** Kelompok tampilan: ID "812-3456-7890" (sisa lama "0812-…" tetap dikelompokkan), lainnya per 3-4. */
export function groupPhone(local: string, countryCode: string): string {
  const d = local.replace(/\D/g, "");
  if (!d) return "";
  const first = countryCode === "62" ? (d.startsWith("0") ? 4 : 3) : 3;
  const parts = [d.slice(0, first)];
  for (let i = first; i < d.length; i += 4) parts.push(d.slice(i, i + 4));
  return parts.filter(Boolean).join("-");
}

/** Contoh nomor seluler per kode negara (tanpa 0 di depan) untuk placeholder field. */
const EXAMPLE_DIGITS: Record<string, string> = {
  "62": "81234567890",
  "60": "123456789",
  "65": "81234567",
  "63": "9171234567",
  "66": "812345678",
  "84": "912345678",
  "673": "7123456",
  "670": "77212345",
  "61": "412345678",
  "81": "9012345678",
  "82": "1012345678",
  "852": "51234567",
  "886": "912345678",
  "966": "512345678",
  "971": "501234567",
  "44": "7400123456",
  "1": "2015550123",
};

/**
 * Placeholder nomor HP sesuai negara (R12): "812-3456-7890" untuk +62 — tanpa "08" karena 0
 * di depan dibuang otomatis. Negara tanpa contoh → null (pakai teks bantuan bawaan field).
 */
export function phoneExample(countryCode: string): string | null {
  const d = EXAMPLE_DIGITS[countryCode];
  return d ? groupPhone(d, countryCode) : null;
}

export function smartPhoneInput(
  raw: string,
  countryCode: string,
): { countryCode: string; local: string } {
  const trimmed = raw.trim();
  let digits = trimmed.replace(/\D/g, "");
  let cc = countryCode;
  const international = trimmed.startsWith("+") || digits.startsWith("00");
  if (digits.startsWith("00")) digits = digits.slice(2);

  if (international) {
    const found = detectCode(digits);
    if (found) {
      cc = found;
      digits = digits.slice(found.length);
    }
  } else if (digits.startsWith(cc) && digits.length >= cc.length + 7) {
    // "62812…" ditempel tanpa "+": kode negara tidak digandakan.
    digits = digits.slice(cc.length);
  } else if (cc === "62" && digits.startsWith("62") && digits.length >= 5) {
    // Nomor HP Indonesia tidak pernah diawali 6 → "62…" pasti kode negara.
    digits = digits.slice(2);
  }
  // Feedback R11: "0" di depan selalu dibuang (08… → 8…) — tampilan & nilai tersimpan seragam
  // (+62 812-…), baik diketik maupun ditempel.
  digits = digits.replace(/^0+/, "");
  return { countryCode: cc, local: groupPhone(digits.slice(0, MAX_LOCAL), cc) };
}
