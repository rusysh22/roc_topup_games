/**
 * Template email auth (ACC-01). Murni (tanpa I/O) agar bisa diuji unit.
 * Teks sederhana + HTML minimal (tanpa gambar/tracking). Warna literal dari design/tokens.css
 * karena klien email tidak membaca CSS variable: --void #0A0B0A, --bone #F2F5EF, --volt #39FF7A.
 */
// Relatif (bukan alias): modul murni ini dimuat langsung oleh tes unit.
import { contentLocale, type Locale } from "../../i18n/config";

import type { MailMessage } from "./transport";

export type OtpPurpose = "sign-in" | "email-verification" | "forget-password" | "change-email";

const COPY = {
  id: {
    brand: "Rusydani Diamond",
    subject: {
      "sign-in": "Kode masuk Rusydani Diamond: {otp}",
      "email-verification": "Kode verifikasi email: {otp}",
      "forget-password": "Kode atur ulang password: {otp}",
      "change-email": "Kode ganti email: {otp}",
    },
    intro: {
      "sign-in": "Pakai kode ini untuk masuk ke akunmu.",
      "email-verification": "Pakai kode ini untuk memverifikasi emailmu.",
      "forget-password": "Pakai kode ini untuk membuat password baru.",
      "change-email": "Pakai kode ini untuk mengganti email akunmu.",
    },
    expires: "Kode berlaku {minutes} menit dan hanya bisa dipakai sekali.",
    ignore: "Tidak merasa meminta kode ini? Abaikan email ini; akunmu tetap aman.",
    never: "Tim kami tidak pernah meminta kode ini lewat chat atau telepon.",
  },
  en: {
    brand: "Rusydani Diamond",
    subject: {
      "sign-in": "Your Rusydani Diamond sign-in code: {otp}",
      "email-verification": "Your email verification code: {otp}",
      "forget-password": "Your password reset code: {otp}",
      "change-email": "Your email change code: {otp}",
    },
    intro: {
      "sign-in": "Use this code to sign in to your account.",
      "email-verification": "Use this code to verify your email.",
      "forget-password": "Use this code to set a new password.",
      "change-email": "Use this code to change your account email.",
    },
    expires: "The code is valid for {minutes} minutes and can be used once.",
    ignore: "Didn't request this code? Ignore this email; your account is safe.",
    never: "Our team will never ask for this code by chat or phone.",
  },
} as const;

function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function otpMail(input: {
  to: string;
  otp: string;
  purpose: OtpPurpose;
  locale: Locale;
  minutes: number;
}): MailMessage {
  const c = COPY[contentLocale(input.locale)];
  const vars = { otp: input.otp, minutes: input.minutes };
  const subject = fill(c.subject[input.purpose], vars);
  const lines = [
    c.intro[input.purpose],
    "",
    input.otp,
    "",
    fill(c.expires, vars),
    c.never,
    c.ignore,
  ];
  const text = `${c.brand}\n\n${lines.join("\n")}\n`;
  const html = `<!doctype html><html lang="${input.locale}"><body style="margin:0;background:#0A0B0A;color:#F2F5EF;font-family:Lexend,Arial,sans-serif">
<div style="max-width:480px;margin:0 auto;padding:32px 24px">
<p style="margin:0 0 24px;font-weight:700;font-size:18px">${c.brand}</p>
<p style="margin:0 0 16px;font-size:15px">${escapeHtml(c.intro[input.purpose])}</p>
<p style="margin:0 0 16px;font-family:'JetBrains Mono',monospace;font-size:32px;letter-spacing:8px;color:#39FF7A">${escapeHtml(input.otp)}</p>
<p style="margin:0 0 8px;font-size:13px">${escapeHtml(fill(c.expires, vars))}</p>
<p style="margin:0 0 8px;font-size:13px">${escapeHtml(c.never)}</p>
<p style="margin:0;font-size:13px">${escapeHtml(c.ignore)}</p>
</div></body></html>`;
  return { to: input.to, subject, text, html };
}

const INVITE = {
  id: {
    subject: "Undangan tim CMS Rusydani Diamond",
    intro: "{inviter} mengundangmu ke CMS Rusydani Diamond sebagai {role}.",
    steps:
      "Daftar atau masuk dengan email ini, aktifkan verifikasi 2 langkah (2FA) di pengaturan akun, lalu buka CMS:",
    ignore: "Tidak mengenal pengundang? Abaikan email ini.",
  },
  en: {
    subject: "Rusydani Diamond CMS team invitation",
    intro: "{inviter} invited you to the Rusydani Diamond CMS as {role}.",
    steps:
      "Sign up or sign in with this email, turn on two-step verification (2FA) in your account settings, then open the CMS:",
    ignore: "Don't know the sender? Ignore this email.",
  },
} as const;

/** Undangan pengguna CMS (09 §5). `link` = URL absolut halaman login CMS. */
export function cmsInviteMail(input: {
  to: string;
  inviter: string;
  role: string;
  link: string;
  locale: Locale;
}): MailMessage {
  const c = INVITE[contentLocale(input.locale)];
  const vars = { inviter: input.inviter, role: input.role };
  const intro = fill(c.intro, vars);
  const text = `${COPY[contentLocale(input.locale)].brand}\n\n${intro}\n\n${c.steps}\n${input.link}\n\n${c.ignore}\n`;
  const html = `<!doctype html><html lang="${input.locale}"><body style="margin:0;background:#0A0B0A;color:#F2F5EF;font-family:Lexend,Arial,sans-serif">
<div style="max-width:480px;margin:0 auto;padding:32px 24px">
<p style="margin:0 0 24px;font-weight:700;font-size:18px">${COPY[contentLocale(input.locale)].brand}</p>
<p style="margin:0 0 16px;font-size:15px">${escapeHtml(intro)}</p>
<p style="margin:0 0 16px;font-size:15px">${escapeHtml(c.steps)}</p>
<p style="margin:0 0 24px;font-size:15px"><a href="${escapeHtml(input.link)}" style="color:#39FF7A">${escapeHtml(input.link)}</a></p>
<p style="margin:0;font-size:13px">${escapeHtml(c.ignore)}</p>
</div></body></html>`;
  return { to: input.to, subject: c.subject, text, html };
}
