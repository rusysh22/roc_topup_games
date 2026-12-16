"use server";

import { redirect } from "next/navigation";

import { localePath } from "@/lib/routes";
import { authHeaders } from "@/server/auth-actions";
import { auth } from "@/server/auth";
import { safeLocale } from "@/server/cms-actions";

/** Keluar dari CMS = keluar dari sesi akun (satu sesi Better Auth). */
export async function signOutAction(locale: string): Promise<void> {
  const loc = safeLocale(locale);
  try {
    await auth.api.signOut({ headers: await authHeaders(loc) });
  } catch {
    // Sesi sudah tidak ada → tetap anggap keluar.
  }
  redirect(localePath(loc, "/cms/login"));
}
