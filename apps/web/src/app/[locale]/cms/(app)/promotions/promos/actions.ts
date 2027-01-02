"use server";

import type { FormState } from "@/components/cms/form-state";
import { fromWibInputValue } from "@/lib/format";
import { pctToBp } from "@/lib/percent";
import { fieldErrors } from "@/server/catalog/schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale, uploadImage } from "@/server/cms-actions";
import { promoCodeInput, savePromoCode } from "@/server/cms/promos";

export async function savePromoAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw: Record<string, unknown> = formObject(fd);
  raw.startsAt = fromWibInputValue(String(raw.startsAt ?? ""));
  raw.endsAt = fromWibInputValue(String(raw.endsAt ?? ""));
  raw.scopeCategoryIds = fd.getAll("scopeCategoryIds").map(String);
  raw.scopeGameIds = fd.getAll("scopeGameIds").map(String);
  raw.scopeMethodCodes = fd.getAll("scopeMethodCodes").map(String);
  raw.scopeTiers = fd.getAll("scopeTiers").map(String);

  // Form memakai persen biasa (10 = 10%); yang disimpan basis poin.
  const value = String(raw.value ?? "").trim();
  raw.value =
    raw.type === "PERCENT" ? String((value && pctToBp(value)) ?? "") : value.replace(/[^\d-]/g, "");

  const pre = promoCodeInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const image = await uploadImage(fd, "image", "promos");
  if (image.error) return fail({ image: image.error });
  const imageKey = image.key ?? (fd.get("removeImage") === "on" ? null : undefined);
  const result = await savePromoCode(actor, id, raw, { imageKey });
  return finish(result, safeLocale(locale), id, "/cms/promotions/promos");
}
