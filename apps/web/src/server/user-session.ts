import "server-only";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import type { Locale } from "@/i18n/config";
import { localePath } from "@/lib/routes";

import { auth } from "./auth";

/**
 * Sesi pengguna toko (Better Auth). Satu pembacaan per request lewat `cache`.
 * Halaman akun memakai `requireUser`; halaman publik (checkout, header) memakai `currentUser`.
 */

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  phone: string;
  tier: "PUBLIC" | "MEMBER" | "RESELLER";
  twoFactorEnabled: boolean;
  createdAt: Date;
};

export type CurrentSession = {
  user: SessionUser;
  session: { id: string; createdAt: Date; expiresAt: Date };
};

function tierOf(value: unknown): SessionUser["tier"] {
  return value === "MEMBER" || value === "RESELLER" ? value : "PUBLIC";
}

export const currentSession = cache(async (): Promise<CurrentSession | null> => {
  // Header Cookie dibangun dari `cookies()`, bukan `headers()` mentah: setelah server action
  // mengganti token sesi (ganti password, aktif/nonaktif 2FA), render ulang di respons yang sama
  // hanya melihat cookie baru lewat `cookies()`; `headers()` masih membawa token lama yang sudah
  // dicabut → pengguna terlempar ke halaman masuk.
  const requestHeaders = new Headers(await headers());
  const jar = (await cookies()).toString();
  if (jar) requestHeaders.set("cookie", jar);
  else requestHeaders.delete("cookie");
  const result = await auth.api.getSession({ headers: requestHeaders });
  if (!result) return null;
  const u = result.user as typeof result.user & {
    phone?: string;
    tier?: string;
    twoFactorEnabled?: boolean | null;
  };
  return {
    user: {
      id: u.id,
      name: u.name,
      email: u.email,
      emailVerified: u.emailVerified,
      phone: u.phone ?? "",
      tier: tierOf(u.tier),
      twoFactorEnabled: Boolean(u.twoFactorEnabled),
      createdAt: u.createdAt,
    },
    session: {
      id: result.session.id,
      createdAt: result.session.createdAt,
      expiresAt: result.session.expiresAt,
    },
  };
});

export async function currentUser(): Promise<SessionUser | null> {
  return (await currentSession())?.user ?? null;
}

/** Halaman yang butuh login: belum masuk → halaman masuk dengan `next` kembali ke sini. */
export async function requireUser(locale: Locale, here: string): Promise<CurrentSession> {
  const s = await currentSession();
  if (!s) {
    redirect(`${localePath(locale, "/auth/sign-in")}?next=${encodeURIComponent(here)}`);
  }
  return s;
}
