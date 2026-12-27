import "server-only";

import type { Locale } from "@/i18n/config";
import { localePath } from "@/lib/routes";

import { db } from "../db";

/**
 * Saran memasang PIN & 2FA setelah masuk (D-051, D-052). Opsional dan hanya sampai pengguna
 * menutupnya sekali. Akun tanpa password (Google) dilewati: PIN & 2FA butuh password.
 */
export async function needsSecurityPrompt(userId: string): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      pinHash: true,
      twoFactorEnabled: true,
      securityPromptAt: true,
      accounts: { where: { providerId: "credential" }, select: { id: true }, take: 1 },
    },
  });
  if (!user || user.securityPromptAt || user.accounts.length === 0) return false;
  return !user.pinHash || !user.twoFactorEnabled;
}

/** Tujuan setelah masuk: halaman saran (membawa `next`) atau langsung `target`. */
export async function afterSignIn(
  userId: string | undefined,
  locale: Locale,
  target: string,
): Promise<string> {
  if (!userId || !(await needsSecurityPrompt(userId))) return target;
  return `${localePath(locale, "/auth/secure")}?next=${encodeURIComponent(target)}`;
}

export async function dismissSecurityPrompt(userId: string): Promise<void> {
  await db.user.updateMany({
    where: { id: userId, securityPromptAt: null },
    data: { securityPromptAt: new Date() },
  });
}
