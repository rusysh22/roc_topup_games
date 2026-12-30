"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";
import { actionActor } from "@/server/cms-auth";
import {
  resolveAdminAlertById,
  runCmsSupplierSync,
  saveCmsSupplier,
  toggleCmsSuppliers,
} from "@/server/cms/suppliers";
import { ForbiddenError } from "@/server/policy";

export async function saveSupplierAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const result = await saveCmsSupplier(actor, id, formObject(fd));
  return finish(result, safeLocale(locale), id, "/cms/suppliers");
}

export async function bulkToggleSuppliersAction(active: boolean, fd: FormData): Promise<void> {
  const actor = await actionActor();
  if (!actor) return;
  const ids = fd.getAll("ids").filter((v): v is string => typeof v === "string");
  await toggleCmsSuppliers(actor, ids, active);
  revalidatePath("/[locale]/cms/suppliers", "page");
}

export async function syncSuppliersAction(locale: string): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  try {
    const summary = await runCmsSupplierSync(actor);
    const loc = safeLocale(locale);
    revalidatePath(`/${loc}/cms/suppliers`, "page");
    revalidatePath(`/${loc}/cms/suppliers/mappings`, "page");
    revalidatePath(`/${loc}/cms/catalog/skus`, "page");
    if (summary.suppliersFailed > 0) return fail({ _form: "failed" });
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    return fail({ _form: "failed" });
  }
}

export async function resolveAlertAction(alertId: string, locale: string): Promise<void> {
  const actor = await actionActor();
  if (!actor) return;
  await resolveAdminAlertById(actor, alertId);
  const loc = safeLocale(locale);
  revalidatePath(`/${loc}/cms/suppliers`, "page");
}
