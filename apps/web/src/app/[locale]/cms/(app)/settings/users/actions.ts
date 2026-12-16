"use server";

import type { FormState } from "@/components/cms/form-state";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";
import { saveCmsUser } from "@/server/cms-users";

export async function saveCmsUserAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const loc = safeLocale(locale);
  const result = await saveCmsUser(actor, id, formObject(fd), loc);
  return finish(result, loc, id, "/cms/settings/users");
}
