"use server";

import type { FormState } from "@/components/cms/form-state";
import { fromWibInputValue } from "@/lib/format";
import { fieldErrors } from "@/server/catalog/schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";
import { cmsPageInput, saveCmsPage } from "@/server/cms/content";

export async function saveCmsPageAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  raw.startsAt = fromWibInputValue(String(raw.startsAt ?? ""));
  raw.endsAt = fromWibInputValue(String(raw.endsAt ?? ""));
  const pre = cmsPageInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const result = await saveCmsPage(actor, id, raw);
  return finish(result, safeLocale(locale), id, "/cms/content/pages");
}
