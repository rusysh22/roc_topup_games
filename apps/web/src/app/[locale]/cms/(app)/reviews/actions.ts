"use server";

import type { FormState } from "@/components/cms/form-state";
import { fieldErrors } from "@/server/catalog/schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";
import { reviewModerationInput, saveReviewModeration } from "@/server/reviews/service";

export async function saveReviewModerationAction(
  id: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  const pre = reviewModerationInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const result = await saveReviewModeration(actor, id, raw);
  return finish(result, safeLocale(locale), id, "/cms/reviews");
}
