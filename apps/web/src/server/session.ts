import "server-only";

import { headers } from "next/headers";

import { cms2faExempt } from "@/lib/auth/cms-exempt";
import { cmsSessionExpired } from "@/lib/auth/cms-session";

import type { Actor } from "./audit";
import { db } from "./db";
import { currentSession } from "./user-session";

/**
 * Akses CMS (Batch 04, 09 §5) — satu pintu untuk layout, halaman, dan aksi CMS.
 *
 * Login CMS = login Better Auth biasa (email + password + 2FA), lalu:
 * 1. Akun ditautkan ke `CmsUser` lewat `userId`; tautan pertama dibuat otomatis bila email
 *    akun SUDAH terverifikasi dan sama dengan email undangan CMS (belum tertaut ke akun lain).
 * 2. `CmsUser` harus aktif.
 * 3. 2FA wajib aktif — tanpa itu pengguna diarahkan mendaftarkan 2FA dulu.
 * 4. Sesi CMS berlaku maks 12 jam sejak login; setelahnya wajib masuk ulang (password + 2FA).
 *
 * Login dev "masuk sebagai pengguna seed" (D-019, Batch 02) sudah dihapus.
 */

export type CmsAccess =
  | { status: "ok"; actor: Actor }
  | { status: "signedOut" }
  | { status: "noAccess"; email: string }
  | { status: "needs2fa" }
  | { status: "expired" };

async function findCmsUser(userId: string, email: string, emailVerified: boolean) {
  const linked = await db.cmsUser.findUnique({ where: { userId } });
  if (linked) return linked;
  if (!emailVerified) return null;
  // Tautkan undangan berdasarkan email — hanya bila belum tertaut ke akun lain (race-safe).
  const linkedNow = await db.cmsUser.updateMany({
    where: { email: email.toLowerCase(), userId: null },
    data: { userId },
  });
  if (linkedNow.count === 0) return null;
  return db.cmsUser.findUnique({ where: { userId } });
}

export async function resolveCmsAccess(nowMs = Date.now()): Promise<CmsAccess> {
  const s = await currentSession();
  if (!s) return { status: "signedOut" };
  const cms = await findCmsUser(s.user.id, s.user.email, s.user.emailVerified);
  if (!cms || !cms.active) return { status: "noAccess", email: s.user.email };
  if (!s.user.twoFactorEnabled && !cms2faExempt(s.user.email)) return { status: "needs2fa" };
  if (cmsSessionExpired(s.session.createdAt, nowMs)) return { status: "expired" };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  return { status: "ok", actor: { id: cms.id, name: cms.name, role: cms.role, ip } };
}

/** Pelaku CMS, atau `null` bila belum masuk / tanpa akses / 2FA belum aktif / sesi kedaluwarsa. */
export async function getCmsActor(): Promise<Actor | null> {
  const access = await resolveCmsAccess();
  return access.status === "ok" ? access.actor : null;
}
