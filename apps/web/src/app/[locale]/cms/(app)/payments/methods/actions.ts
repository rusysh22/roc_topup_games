"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";
import { actionActor } from "@/server/cms-auth";
import { saveCmsPaymentMethod, toggleCmsPaymentMethods } from "@/server/cms/payment-methods";

export async function savePaymentMethodAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const result = await saveCmsPaymentMethod(actor, id, formObject(fd));
  return finish(result, safeLocale(locale), id, "/cms/payments/methods");
}

export async function bulkTogglePaymentMethodsAction(active: boolean, fd: FormData): Promise<void> {
  const actor = await actionActor();
  if (!actor) return;
  const ids = fd.getAll("ids").filter((v): v is string => typeof v === "string");
  await toggleCmsPaymentMethods(actor, ids, active);
  revalidatePath("/[locale]/cms/payments/methods", "page");
}
