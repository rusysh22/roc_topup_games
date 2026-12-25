/**
 * Username (D-042, feedback klien Maple): pengenal masuk unik selain email & nomor WA.
 * Verifikasi & notifikasi tetap lewat email. Fungsi murni (dipakai server & klien).
 *
 * Aturan: 3–20 karakter, huruf kecil a–z, angka, titik, garis bawah; diawali & diakhiri huruf
 * atau angka; minimal satu huruf (agar tidak tertukar dengan nomor WA); tanpa titik/garis bawah
 * ganda. Disimpan huruf kecil (`displayUsername` menyimpan tulisan asli pengguna).
 */
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

const SHAPE = /^[a-z0-9](?:[a-z0-9._]*[a-z0-9])?$/;

/** Kata yang tidak boleh dipakai: menyerupai staf/sistem. */
const RESERVED = new Set([
  "admin",
  "administrator",
  "root",
  "system",
  "support",
  "cs",
  "official",
  "maple",
  "mapletopup",
  "owner",
  "staff",
  "moderator",
]);

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@/, "").toLowerCase();
}

export type UsernameProblem = "length" | "chars" | "reserved";

export function usernameProblem(raw: string): UsernameProblem | null {
  const u = normalizeUsername(raw);
  if (u.length < USERNAME_MIN || u.length > USERNAME_MAX) return "length";
  if (!SHAPE.test(u) || /[._]{2}/.test(u) || !/[a-z]/.test(u)) return "chars";
  if (RESERVED.has(u)) return "reserved";
  return null;
}

export function isValidUsername(raw: string): boolean {
  return usernameProblem(raw) === null;
}

/** Huruf beraksen → ASCII, sisanya selain a–z0–9 dibuang. */
function slugWords(text: string): string[] {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * Calon username dari nama & email, urut dari yang paling "rapi". `seed` (0–999) untuk akhiran
 * angka agar saran berbeda tiap kali tombol "Buat otomatis" ditekan. Hanya yang valid.
 */
export function usernameCandidates(name: string, email = "", seed = 0): string[] {
  const words = slugWords(name).slice(0, 3);
  const local = slugWords(email.split("@")[0] ?? "").join("");
  const n = (k: number) => String(((seed + k * 37) % 900) + 100);
  const base = words.join("");
  const raw = [
    base,
    words.join("."),
    words.join("_"),
    words[0] && words[1] ? `${words[0]}${words[1][0]}` : "",
    local,
    base && `${base}${n(1)}`,
    words[0] && `${words[0]}.${n(2)}`,
    local && `${local}${n(3)}`,
    base && `${base}_${n(4)}`,
    `pemain${n(5)}`,
  ];
  const out: string[] = [];
  for (const c of raw) {
    const u = (c ?? "").slice(0, USERNAME_MAX).replace(/[._]+$/, "");
    if (u && isValidUsername(u) && !out.includes(u)) out.push(u);
  }
  return out;
}
