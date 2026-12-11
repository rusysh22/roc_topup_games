import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import type { Locale } from "@/i18n/config";
import { localePath } from "@/lib/routes";

import type { Actor } from "./audit";
import { can, type Permission } from "./policy";
import { getCmsActor } from "./session";

/** Satu query pengguna per request, dipakai layout, halaman, dan aksi. */
export const currentActor = cache(getCmsActor);

/** Halaman CMS: belum masuk → ke halaman login. */
export async function requireActor(locale: Locale): Promise<Actor> {
  const actor = await currentActor();
  if (!actor) redirect(localePath(locale, "/cms/login"));
  return actor;
}

/** Halaman yang butuh izin: `null` bila peran tidak berizin (halaman merender status terlarang). */
export async function actorWith(locale: Locale, permission: Permission): Promise<Actor | null> {
  const actor = await requireActor(locale);
  return can(actor.role, permission) ? actor : null;
}

/** Aksi server: tanpa sesi → `null` (aksi mengembalikan error `forbidden`, bukan redirect). */
export async function actionActor(): Promise<Actor | null> {
  return currentActor();
}
