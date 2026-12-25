"use server";

import type { FormState } from "@/components/cms/form-state";
import { saveSkuGroup } from "@/server/catalog/sku-groups";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, iconImage, noticeImage, safeLocale } from "@/server/cms-actions";
import { fieldErrors, skuGroupInput } from "@/server/catalog/schemas";

export async function saveSkuGroupAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  // Validasi dulu agar gambar tidak tersimpan untuk isian yang ditolak.
  const pre = skuGroupInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const image = await noticeImage(fd);
  if (image.error) return fail({ noticeImage: image.error });
  const icon = await iconImage(fd);
  if (icon.error) return fail({ iconImage: icon.error });
  const result = await saveSkuGroup(actor, id, raw, {
    ...(image.key !== undefined && { noticeImageKey: image.key }),
    ...(icon.key !== undefined && { iconKey: icon.key }),
  });
  return finish(result, safeLocale(locale), id, "/cms/catalog/sku-groups");
}
