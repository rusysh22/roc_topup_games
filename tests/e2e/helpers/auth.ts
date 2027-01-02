import { createHmac, randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { expect, type BrowserContext, type Page } from "@playwright/test";

/**
 * Helper E2E auth (Batch 04). Email dikirim transport `dev-outbox` ke `apps/web/.data/mail`
 * (cwd `next dev` = apps/web). Akun uji memakai domain `example.test` (RFC 2606) dan
 * diawali `e2e-` → dihapus global-teardown.
 */

export const MAIL_DIR = path.resolve("apps/web/.data/mail");
export const PASSWORD = "Rahasia-Uji-123";

/** Kode 6 digit terbaru yang dikirim ke `email` (menunggu sampai 10 dtk). */
export async function readOtp(email: string, after = 0): Promise<string> {
  const oldest = new Date(Math.max(0, after - 5_000)).toISOString().replace(/[:.]/g, "-");
  for (let i = 0; i < 40; i++) {
    if (existsSync(MAIL_DIR)) {
      const files = readdirSync(MAIL_DIR)
        // Nama berkas diawali waktu ISO: email lama (atau rusak) tidak ikut dibaca.
        .filter((f) => f.endsWith(".json") && f.slice(0, 23) >= oldest)
        .sort()
        .reverse();
      for (const f of files) {
        let m: { to: string; subject: string; sentAt: string };
        try {
          m = JSON.parse(readFileSync(path.join(MAIL_DIR, f), "utf8"));
        } catch {
          continue; // masih ditulis server; dibaca lagi di putaran berikutnya
        }
        if (m.to === email && Date.parse(m.sentAt) >= after) {
          const code = /(\d{6})/.exec(m.subject)?.[1];
          if (code) return code;
        }
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`OTP untuk ${email} tidak ditemukan di ${MAIL_DIR}`);
}

export function uniqueEmail(tag = "u"): string {
  return `e2e-${tag}-${Date.now().toString(36)}${randomBytes(3).toString("hex")}@example.test`;
}

/** Nomor WA unik (wajib sejak Batch 12A) — 812 + 8 digit acak. */
export function uniquePhone(): string {
  return `812${String(randomBytes(4).readUInt32BE(0) % 100_000_000).padStart(8, "0")}`;
}

/** Username unik (D-042) dari jam + acak, selalu valid (diawali huruf). */
export function uniqueUsername(tag = "u"): string {
  return `e2e${tag}${Date.now().toString(36)}${randomBytes(2).toString("hex")}`.slice(0, 20);
}

/** Isi field daftar yang wajib selain nama/email/password: WhatsApp & username. */
export async function fillSignUpExtras(
  page: Page,
  opts: { phone?: string; username?: string } = {},
): Promise<{ phone: string; username: string }> {
  const phone = opts.phone ?? uniquePhone();
  const username = opts.username ?? uniqueUsername();
  await page.locator("input[name=phone]").fill(phone);
  await page.locator("input[name=username]").fill(username);
  return { phone, username };
}

/**
 * Daftar + verifikasi lewat UI (alur nyata, server action) lalu berakhir masuk di /account.
 * Lebih lambat dari API, tapi tidak bergantung pada Origin/BETTER_AUTH_URL.
 */
export async function signUpVerified(
  page: Page,
  opts: { name?: string; email?: string; username?: string; locale?: "id" | "en" } = {},
): Promise<{ email: string; name: string; username: string }> {
  const name = opts.name ?? "Uji Pemain";
  const email = opts.email ?? uniqueEmail();
  const locale = opts.locale ?? "id";
  const started = Date.now() - 1000;
  await isolateIp(page);
  await page.goto(`/${locale}/auth/sign-up`);
  await page.locator("input[name=name]").fill(name);
  await page.locator("input[name=email]").fill(email);
  const { username } = await fillSignUpExtras(page, { username: opts.username });
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.locator("input[name=confirm]").fill(PASSWORD);
  await page.locator("input[name=agree]").check();
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(/\/auth\/verify/);
  await page.locator("input[name=otp]").fill(await readOtp(email, started));
  await page.locator("form button[type=submit]").first().click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/account`));
  return { email, name, username };
}

export async function signInPassword(page: Page, login: string, password = PASSWORD, next = "") {
  await page.goto(`/id/auth/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  // Field masuk bernama `login` (email / username / nomor WA) sejak D-040.
  await page.locator("input[name=login]").fill(login);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
}

/** Saran PIN & 2FA setelah masuk pertama kali (D-051): lewati. */
export async function skipSecurityPrompt(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/auth\/secure\?next=/);
  await page.getByRole("button", { name: "Lewati dulu" }).click();
}

// ------------------------------------------------------------ TOTP (RFC 6238)

function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = input.replace(/[\s=]/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) throw new Error(`karakter base32 tidak valid: ${ch}`);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** Kode TOTP dari rahasia base32 (seperti di URI otpauth / tampilan "kunci manual"). */
export function totp(secret: string, now = Date.now(), period = 30, digits = 6): string {
  return totpFromKey(base32Decode(secret), now, period, digits);
}

function totpFromKey(key: Buffer, now: number, period: number, digits: number): string {
  const counter = Math.floor(now / 1000 / period);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", key).update(buf).digest();
  const offset = h[h.length - 1]! & 0x0f;
  const code = (h.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return String(code).padStart(digits, "0");
}

// ------------------------------------------------------------ Isolasi IP

/**
 * Rate limit auth dihitung per IP (`x-forwarded-for`). Semua tes datang dari 127.0.0.1, jadi
 * tiap tes memakai IP acak (TEST-NET-2, RFC 5737) agar tes paralel tidak saling memblokir.
 */
export async function isolateIp(page: Page): Promise<void> {
  const ip = `198.51.100.${1 + Math.floor(Math.random() * 254)}`;
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });
}

// ------------------------------------------------------------ CMS (akun seed dev)

/** Sama dengan nilai bawaan `apps/web/src/lib/auth/dev-credentials.ts` (seed dev). */
const CMS_PASSWORD = process.env.SEED_CMS_PASSWORD || "Rahasia-Dev-123";
const CMS_TOTP_SECRET = process.env.SEED_CMS_TOTP_SECRET || "rddevcmstotpsecret00000000000001";

export const CMS_EMAIL = {
  "Owner Demo": "owner@demo.local",
  "Ops Demo": "ops@demo.local",
  "CS Demo": "cs@demo.local",
  "Finance Demo": "finance@demo.local",
  "Konten Demo": "content@demo.local",
} as const;
export type CmsSeedUser = keyof typeof CMS_EMAIL;

type Cookies = Awaited<ReturnType<BrowserContext["cookies"]>>;
const cmsSessions = new Map<string, Cookies>();

/**
 * Masuk CMS lewat alur asli: email + password → kode 2FA (dihitung dari rahasia seed) → /cms.
 * Cookie sesi disimpan per worker per pengguna agar login penuh hanya sekali (rate limit
 * per email & beban DB dev); sesi yang ditolak otomatis diulang.
 */
export async function signInCms(page: Page, name: CmsSeedUser): Promise<void> {
  const email = CMS_EMAIL[name];
  await isolateIp(page);
  const cached = cmsSessions.get(email);
  if (cached) {
    await page.context().addCookies(cached);
    await page.goto("/id/cms");
    if (/\/id\/cms$/.test(new URL(page.url()).pathname)) return;
    await page.context().clearCookies();
  }
  await page.goto("/id/cms/login");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(CMS_PASSWORD);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/\/id\/auth\/two-factor/, { timeout: 20_000 });
  await page
    .locator("input[name=code]")
    .fill(totpFromKey(Buffer.from(CMS_TOTP_SECRET, "utf8"), Date.now(), 30, 6));
  await page.getByRole("button", { name: "Verifikasi" }).click();
  // Dev server + DB satu koneksi bisa lambat saat banyak worker paralel.
  await expect(page).toHaveURL(/\/id\/cms$/, { timeout: 20_000 });
  cmsSessions.set(
    email,
    (await page.context().cookies()).filter((c) => c.name.startsWith("rd.")),
  );
}

/**
 * HP: ringkasan terbuka sendiri saat semua isian checkout terisi dan menutupi halaman. Tes yang tidak
 * menguji perilaku itu menutupnya otomatis (Esc) agar tetap bisa mengisi form / memakai bar.
 */
export async function closeAutoSummary(page: Page): Promise<void> {
  const sheet = page.locator('dialog[open]:has([data-testid="buy"])');
  await page.addLocatorHandler(sheet, async () => {
    await page.keyboard.press("Escape");
  });
}
