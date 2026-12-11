"use server";

import type { FormState } from "@/components/cms/form-state";
import { saveCategory } from "@/server/catalog/categories";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";

export async function saveCategoryAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const result = await saveCategory(actor, id, formObject(fd));
  return finish(result, safeLocale(locale), id, "/cms/catalog/categories");
}
