import { normalizeWhatsApp } from "../checkout/account";

import { isValidUsername, normalizeUsername } from "./username";

/**
 * Identitas masuk (OI-19, D-040, D-042): email, nomor WhatsApp, **atau** username. Fungsi murni.
 * Nomor tanpa `+` dianggap Indonesia (08…/628…); nomor luar negeri ditulis dengan `+kode`.
 */
export type LoginId =
  | { kind: "email"; value: string }
  | { kind: "phone"; value: string }
  | { kind: "username"; value: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseLoginId(raw: string): LoginId | null {
  const v = raw.trim();
  if (!v || v.length > 254) return null;
  // "@nama" = username (gaya media sosial), bukan email.
  if (v.startsWith("@") && !v.slice(1).includes("@")) {
    return isValidUsername(v) ? { kind: "username", value: normalizeUsername(v) } : null;
  }
  if (v.includes("@")) {
    const email = v.toLowerCase();
    return EMAIL_RE.test(email) ? { kind: "email", value: email } : null;
  }
  const id = normalizeWhatsApp(v);
  if (id) return { kind: "phone", value: id };
  const compact = v.replace(/[\s.\-()]/g, "");
  if (compact.startsWith("+") && /^\+[1-9]\d{7,14}$/.test(compact)) {
    return { kind: "phone", value: compact.slice(1) };
  }
  // Username wajib punya huruf → tidak pernah tertukar dengan nomor WA.
  if (isValidUsername(v)) return { kind: "username", value: normalizeUsername(v) };
  return null;
}
