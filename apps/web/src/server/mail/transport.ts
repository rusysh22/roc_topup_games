import "server-only";

import { randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { createTransport, type Transporter } from "nodemailer";

/**
 * Adapter pengiriman email (05 §6: SMTP_*). Dua transport:
 *
 * - `smtp`  — nodemailer ke SMTP_HOST/PORT. Satu-satunya transport yang sah di production.
 * - `dev-outbox` — menulis surat sebagai JSON ke `MAIL_OUTBOX_DIR` (default `.data/mail`),
 *   dibaca halaman `/dev/mail` dan tes E2E. MATI di production.
 *
 * Pilihan lewat `MAIL_TRANSPORT`. Kosong → `dev-outbox` di luar production, `smtp` di production.
 * Production tanpa SMTP_HOST → `MailNotConfiguredError` (tidak pernah pura-pura terkirim).
 */

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type StoredMail = MailMessage & { id: string; sentAt: string };

export class MailNotConfiguredError extends Error {
  constructor() {
    super("Pengiriman email belum dikonfigurasi (SMTP_HOST / MAIL_TRANSPORT)");
    this.name = "MailNotConfiguredError";
  }
}

type TransportName = "smtp" | "dev-outbox";

export function mailTransportName(env: NodeJS.ProcessEnv = process.env): TransportName {
  const wanted = env.MAIL_TRANSPORT?.trim();
  // SEMENTARA (uji pendaftaran tanpa SMTP): production boleh memakai dev-outbox hanya bila
  // MAIL_TRANSPORT=dev-outbox diset eksplisit. Surat ditulis ke disk server, tidak ditampilkan
  // di web (/dev/mail tetap 404). Cabut env itu begitu SMTP_HOST tersedia.
  if (env.NODE_ENV === "production") return wanted === "dev-outbox" ? "dev-outbox" : "smtp";
  return wanted === "smtp" ? "smtp" : "dev-outbox";
}

export function outboxDir(env: NodeJS.ProcessEnv = process.env): string {
  // Sama dengan STORAGE_DIR: relatif terhadap cwd proses (apps/web saat `next dev`).
  return path.resolve(
    /*turbopackIgnore: true*/ env.MAIL_OUTBOX_DIR?.trim() ||
      path.join(process.cwd(), ".data", "mail"),
  );
}

let smtp: Transporter | null = null;

function smtpTransport(): Transporter {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) throw new MailNotConfiguredError();
  if (!smtp) {
    const port = Number.parseInt(process.env.SMTP_PORT ?? "", 10) || 587;
    const user = process.env.SMTP_USER?.trim();
    smtp = createTransport({
      host,
      port,
      secure: port === 465,
      ...(user && { auth: { user, pass: process.env.SMTP_PASS ?? "" } }),
    });
  }
  return smtp;
}

export async function deliverMail(message: MailMessage): Promise<void> {
  if (mailTransportName() === "smtp") {
    const from = process.env.MAIL_FROM?.trim();
    if (!from) throw new MailNotConfiguredError();
    await smtpTransport().sendMail({ from, ...message });
    return;
  }
  const dir = outboxDir();
  await mkdir(dir, { recursive: true });
  const sentAt = new Date().toISOString();
  const id = `${sentAt.replace(/[:.]/g, "-")}-${randomBytes(4).toString("hex")}`;
  const stored: StoredMail = { id, sentAt, ...message };
  await writeFile(path.join(dir, `${id}.json`), JSON.stringify(stored, null, 2), "utf8");
}

/** Surat terbaru di kotak surat dev (halaman /dev/mail). Kosong di production. */
export async function readDevOutbox(limit = 30): Promise<StoredMail[]> {
  if (mailTransportName() !== "dev-outbox") return [];
  const dir = outboxDir();
  let names: string[];
  try {
    names = (await readdir(dir)).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
  names.sort().reverse();
  const out: StoredMail[] = [];
  for (const name of names.slice(0, limit)) {
    try {
      out.push(JSON.parse(await readFile(path.join(dir, name), "utf8")) as StoredMail);
    } catch {
      // Berkas rusak/terpotong: lewati.
    }
  }
  return out;
}
