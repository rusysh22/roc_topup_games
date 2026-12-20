"use server";

import type { FormState } from "@/components/cms/form-state";
import { fromWibInputValue } from "@/lib/format";
import { articleInput, fieldErrors } from "@/server/catalog/schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale, uploadImage } from "@/server/cms-actions";
import { saveArticle } from "@/server/content/articles";

export async function saveArticleAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  raw.publishedAt = fromWibInputValue(raw.publishedAt ?? "");
  const pre = articleInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const image = await uploadImage(fd, "image", "articles");
  if (image.error) return fail({ image: image.error });
  const result = await saveArticle(actor, id, raw, { imageKey: image.key });
  return finish(result, safeLocale(locale), id, "/cms/promotions/articles");
}
