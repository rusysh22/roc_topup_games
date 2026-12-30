import bcrypt from "bcryptjs";

/**
 * Password dari situs lama MapleCGG (D-051): bcrypt PHP (`$2y$…`).
 *
 * PHP lama tidak meng-hash password apa adanya. Daftar & ganti password melewatkannya ke
 * `htmlspecialchars` lalu `mysqli_real_escape_string`; halaman masuk hanya ke yang kedua; admin
 * & lupa password memakai teks polos. Untuk password tanpa karakter khusus ketiganya sama
 * (satu kali bcrypt); selain itu semua bentuk dicoba agar pengguna tetap bisa masuk.
 */

const BCRYPT_RE = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

export function isLegacyHash(hash: string): boolean {
  return BCRYPT_RE.test(hash);
}

const SQL_ESCAPES: Record<string, string> = {
  "\0": "\\0",
  "\n": "\\n",
  "\r": "\\r",
  "\\": "\\\\",
  "'": "\\'",
  '"': '\\"',
  "\x1a": "\\Z",
};

/** Setara `mysqli_real_escape_string`. */
function sqlEscape(value: string): string {
  return value.replace(/[\0\n\r\\'"\x1a]/g, (ch) => SQL_ESCAPES[ch]!);
}

/** Setara `htmlspecialchars` PHP ≥ 8.1 (ENT_QUOTES). */
function htmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Bentuk-bentuk yang mungkin di-hash situs lama, tanpa duplikat. */
export function legacyPasswordForms(password: string): string[] {
  return [...new Set([password, sqlEscape(password), sqlEscape(htmlEscape(password))])];
}

export async function verifyLegacyPassword(hash: string, password: string): Promise<boolean> {
  if (!isLegacyHash(hash)) return false;
  for (const form of legacyPasswordForms(password)) {
    if (await bcrypt.compare(form, hash)) return true;
  }
  return false;
}
