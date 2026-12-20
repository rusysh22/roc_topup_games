"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { actionActor } from "@/server/cms-auth";
import { fail, formObject, safeLocale } from "@/server/cms-actions";
import { addSearchAlias, deleteSearchAlias } from "@/server/cms/content";

export async function addAliasAction(
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  const res = await addSearchAlias(actor, raw);
  if (!res.ok) return fail(res.errors);
  const loc = safeLocale(locale);
  revalidatePath(`/${loc}/cms/catalog/aliases`);
  return { status: "saved", errors: {}, at: Date.now() };
}

export async function deleteAliasAction(locale: string, id: string) {
  const actor = await actionActor();
  if (!actor) return;
  await deleteSearchAlias(actor, id);
  const loc = safeLocale(locale);
  revalidatePath(`/${loc}/cms/catalog/aliases`);
}
