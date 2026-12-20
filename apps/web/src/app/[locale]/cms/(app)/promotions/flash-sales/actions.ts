"use server";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { FormState } from "@/components/cms/form-state";
import { fromWibInputValue } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { fieldErrors } from "@/server/catalog/schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, formObject, safeLocale } from "@/server/cms-actions";
import { createFlashSale, flashSaleInput, toggleFlashSaleActive } from "@/server/cms/promos";

export async function createFlashSaleAction(
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw: Record<string, unknown> = formObject(fd);
  raw.startsAt = fromWibInputValue(String(raw.startsAt ?? ""));
  raw.endsAt = fromWibInputValue(String(raw.endsAt ?? ""));
  const pre = flashSaleInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const result = await createFlashSale(actor, raw);
  if (!result.ok) return fail(result.errors);
  const loc = safeLocale(locale);
  revalidatePath(`/${loc}`, "layout");
  redirect(localePath(loc, "/cms/promotions/flash-sales") as Route);
}

export async function toggleFlashSaleAction(locale: string, id: string, nextActive: boolean) {
  const actor = await actionActor();
  if (!actor) return;
  await toggleFlashSaleActive(actor, id, nextActive);
  const loc = safeLocale(locale);
  revalidatePath(`/${loc}/cms/promotions/flash-sales`);
  revalidatePath(`/${loc}`);
  revalidatePath(`/${loc}/promo`);
}
