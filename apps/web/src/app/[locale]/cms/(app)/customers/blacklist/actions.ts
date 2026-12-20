"use server";

import type { FormState } from "@/components/cms/form-state";
import { fieldErrors } from "@/server/catalog/schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";
import { blacklistInput, saveBlacklistEntry } from "@/server/cms/blacklist";

export async function saveBlacklistAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  const pre = blacklistInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const result = await saveBlacklistEntry(actor, id, raw);
  return finish(result, safeLocale(locale), id, "/cms/customers/blacklist");
}
