"use server";

import { revalidatePath } from "next/cache";

import { safeLocale } from "@/server/cms-actions";
import { actionActor } from "@/server/cms-auth";
import { runIntegrityCheckNow } from "@/server/cms/security";
import { resolveAdminAlertById } from "@/server/cms/suppliers";

export async function resolveSecurityAlertAction(alertId: string, locale: string): Promise<void> {
  const actor = await actionActor();
  if (!actor) return;
  await resolveAdminAlertById(actor, alertId);
  revalidatePath(`/${safeLocale(locale)}/cms/security`, "page");
}

/** `true` bila pemeriksaan selesai dijalankan (apa pun hasilnya). */
export async function checkIntegrityAction(locale: string): Promise<boolean> {
  const actor = await actionActor();
  if (!actor) return false;
  try {
    await runIntegrityCheckNow(actor);
  } catch (err) {
    console.error("integrity check:", err);
    return false;
  }
  revalidatePath(`/${safeLocale(locale)}/cms/security`, "layout");
  return true;
}
