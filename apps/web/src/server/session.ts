import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { cookies, headers } from "next/headers";

import type { Actor } from "./audit";
import { db } from "./db";

/**
 * Sesi CMS SEMENTARA (Batch 02) — cookie bertanda tangan HMAC berisi id CmsUser + kedaluwarsa.
 * Login hanya lewat halaman dev "masuk sebagai pengguna seed", yang MATI di production.
 * Batch 04 menggantinya dengan Better Auth + 2FA wajib (09 §5); fungsi `getCmsActor`
 * tetap jadi satu-satunya pintu sehingga pemanggil tidak perlu berubah.
 */

export const CMS_COOKIE = "rd_cms";
const MAX_AGE_SECONDS = 60 * 60 * 8;

/** Login dev hanya di luar production. Satu tempat, dipakai halaman & server action. */
export function devLoginEnabled(): boolean {
  return process.env.NODE_ENV !== "production";
}

function secret(): string {
  const value = process.env.CMS_SESSION_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("CMS_SESSION_SECRET wajib diisi (≥ 32 karakter) di production");
  }
  return "rd-dev-only-cms-session-secret-not-for-production";
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function encodeSession(userId: string, nowMs = Date.now()): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Math.floor(nowMs / 1000) + MAX_AGE_SECONDS }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeSession(token: string | undefined, nowMs = Date.now()): string | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: unknown;
      exp?: unknown;
    };
    if (typeof data.uid !== "string" || typeof data.exp !== "number") return null;
    if (data.exp * 1000 < nowMs) return null;
    return data.uid;
  } catch {
    return null;
  }
}

export async function setCmsSession(userId: string): Promise<void> {
  const store = await cookies();
  store.set(CMS_COOKIE, encodeSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearCmsSession(): Promise<void> {
  const store = await cookies();
  store.delete(CMS_COOKIE);
}

/** Pelaku CMS dari cookie, atau `null` bila belum masuk / pengguna nonaktif. */
export async function getCmsActor(): Promise<Actor | null> {
  const store = await cookies();
  const uid = decodeSession(store.get(CMS_COOKIE)?.value);
  if (!uid) return null;
  const user = await db.cmsUser.findUnique({ where: { id: uid } });
  if (!user || !user.active) return null;
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  return { id: user.id, name: user.name, role: user.role, ip };
}
