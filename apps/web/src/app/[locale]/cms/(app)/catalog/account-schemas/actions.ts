"use server";

import type { FormState } from "@/components/cms/form-state";
import { saveAccountSchema } from "@/server/catalog/account-schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";

export async function saveAccountSchemaAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  let fields: unknown = [];
  try {
    fields = JSON.parse(raw.fields ?? "[]");
  } catch {
    return fail({ fields: "invalid" });
  }
  const result = await saveAccountSchema(actor, id, { name: raw.name, fields });
  return finish(result, safeLocale(locale), id, "/cms/catalog/account-schemas");
}
