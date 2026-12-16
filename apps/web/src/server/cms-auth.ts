import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import type { Locale } from "@/i18n/config";
import { localePath } from "@/lib/routes";

import type { Actor } from "./audit";
import { can, type Permission } from "./policy";
import { resolveCmsAccess } from "./session";

/** Satu resolusi akses per request, dipakai layout, halaman, dan aksi. */
export const currentCmsAccess = cache(() => resolveCmsAccess());

export const currentActor = cache(async (): Promise<Actor | null> => {
  const access = await currentCmsAccess();
  return access.status === "ok" ? access.actor : null;
});

/**
 * Halaman CMS: tiap status tanpa akses diarahkan ke tempat yang bisa menyelesaikannya —
 * belum masuk / sesi > 12 jam / bukan pengguna CMS → halaman login CMS (dengan alasan);
 * 2FA belum aktif → pengaturan akun untuk mendaftarkan 2FA.
 */
export async function requireActor(locale: Locale): Promise<Actor> {
  const access = await currentCmsAccess();
  switch (access.status) {
    case "ok":
      return access.actor;
    case "needs2fa":
      redirect(`${localePath(locale, "/account/settings")}?cms2fa=1`);
    case "expired":
      redirect(`${localePath(locale, "/cms/login")}?expired=1`);
    case "noAccess":
      redirect(`${localePath(locale, "/cms/login")}?denied=1`);
    default:
      redirect(localePath(locale, "/cms/login"));
  }
}

/** Halaman yang butuh izin: `null` bila peran tidak berizin (halaman merender status terlarang). */
export async function actorWith(locale: Locale, permission: Permission): Promise<Actor | null> {
  const actor = await requireActor(locale);
  return can(actor.role, permission) ? actor : null;
}

/** Aksi server: tanpa akses penuh → `null` (aksi mengembalikan error `forbidden`, bukan redirect). */
export async function actionActor(): Promise<Actor | null> {
  return currentActor();
}
