"use server";

import { redirect } from "next/navigation";

import { localePath } from "@/lib/routes";
import { safeLocale } from "@/server/cms-actions";
import { db } from "@/server/db";
import { clearCmsSession, devLoginEnabled, setCmsSession } from "@/server/session";

/** Login dev: masuk sebagai pengguna CMS seed. Ditolak di production (Batch 04: Better Auth + 2FA). */
export async function devSignInAction(locale: string, userId: string): Promise<void> {
  const loc = safeLocale(locale);
  if (!devLoginEnabled()) redirect(localePath(loc, "/cms/login"));
  const user = await db.cmsUser.findUnique({ where: { id: userId } });
  if (!user || !user.active) redirect(localePath(loc, "/cms/login"));
  await setCmsSession(user.id);
  redirect(localePath(loc, "/cms"));
}

export async function signOutAction(locale: string): Promise<void> {
  await clearCmsSession();
  redirect(localePath(safeLocale(locale), "/cms/login"));
}
