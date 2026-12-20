"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { actionActor } from "@/server/cms-auth";
import { fail, safeLocale } from "@/server/cms-actions";
import { updateStoreContentConfig } from "@/server/content/service";

export async function saveContentSettingsAction(
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  try {
    await updateStoreContentConfig(actor, {
      homeSeo: {
        id: String(fd.get("seoId") ?? "").trim(),
        en: String(fd.get("seoEn") ?? "").trim(),
      },
      footer: {
        noteId: String(fd.get("footerId") ?? "").trim(),
        noteEn: String(fd.get("footerEn") ?? "").trim(),
      },
      contactCs: {
        whatsapp: String(fd.get("csWhatsapp") ?? "").trim(),
        email: String(fd.get("csEmail") ?? "").trim(),
        hoursId: String(fd.get("csHoursId") ?? "").trim(),
        hoursEn: String(fd.get("csHoursEn") ?? "").trim(),
      },
    });
    const loc = safeLocale(locale);
    revalidatePath(`/${loc}`);
    revalidatePath(`/${loc}/help`);
    revalidatePath(`/${loc}/contact`);
    revalidatePath(`/${loc}/cms/content/settings`);
    return { status: "saved", errors: {}, at: Date.now() };
  } catch {
    return fail({ _form: "forbidden" });
  }
}
