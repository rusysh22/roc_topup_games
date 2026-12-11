"use server";

import type { FormState } from "@/components/cms/form-state";
import { saveSkuGroup } from "@/server/catalog/sku-groups";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";

export async function saveSkuGroupAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const result = await saveSkuGroup(actor, id, formObject(fd));
  return finish(result, safeLocale(locale), id, "/cms/catalog/sku-groups");
}
