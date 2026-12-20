/**
 * Validasi PIN transaksi (pratinjau keamanan akun, OI-14). Fungsi murni → dipakai klien
 * sekarang dan server saat PIN diimplementasikan (hash di server, tidak pernah disimpan polos).
 */
export type PinError = "format" | "weak" | "match";

/** 6 digit sama semua, atau berurutan naik/turun (123456, 654321) = mudah ditebak. */
export function isWeakPin(pin: string): boolean {
  if (/^(\d)\1{5}$/.test(pin)) return true;
  const digits = [...pin].map(Number);
  const steps = digits.slice(1).map((d, i) => d - (digits[i] ?? 0));
  return steps.every((s) => s === 1) || steps.every((s) => s === -1);
}

export function validatePin(pin: string, confirm: string): PinError | null {
  if (!/^\d{6}$/.test(pin)) return "format";
  if (isWeakPin(pin)) return "weak";
  if (pin !== confirm) return "match";
  return null;
}

/** Salah PIN berturut-turut sebelum dikunci, dan lama kunci (D-039). */
export const PIN_MAX_ATTEMPTS = 5;
export const PIN_LOCK_MINUTES = 15;
