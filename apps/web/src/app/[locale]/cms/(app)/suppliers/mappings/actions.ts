"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { fail, formObject, safeLocale } from "@/server/cms-actions";
import { actionActor } from "@/server/cms-auth";
import { saveCmsSkuSupplier } from "@/server/cms/suppliers";

export async function saveSkuSupplierAction(
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  const result = await saveCmsSkuSupplier(actor, { ...raw, active: raw.active ?? false });
  if (!result.ok) return fail(result.errors);
  const loc = safeLocale(locale);
  revalidatePath(`/${loc}/cms/suppliers/mappings`, "page");
  revalidatePath(`/${loc}/cms/catalog/skus`, "page");
  return { status: "saved", errors: {}, at: Date.now() };
}
