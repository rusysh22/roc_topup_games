"use server";

import type { FormState } from "@/components/cms/form-state";
import { fieldErrors } from "@/server/catalog/schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";
import { faqInput, saveFaq } from "@/server/cms/content";

export async function saveFaqAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  const pre = faqInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const result = await saveFaq(actor, id, raw);
  return finish(result, safeLocale(locale), id, "/cms/content/faqs");
}
