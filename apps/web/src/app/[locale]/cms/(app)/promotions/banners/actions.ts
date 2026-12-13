"use server";

import type { FormState } from "@/components/cms/form-state";
import { fromWibInputValue } from "@/lib/format";
import { saveBanner } from "@/server/catalog/banners";
import { bannerInput, fieldErrors } from "@/server/catalog/schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale, uploadImage } from "@/server/cms-actions";

export async function saveBannerAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  // Input datetime-local dibaca sebagai WIB, bukan zona mesin server.
  raw.startsAt = fromWibInputValue(raw.startsAt ?? "");
  raw.endsAt = fromWibInputValue(raw.endsAt ?? "");
  const pre = bannerInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const image = await uploadImage(fd, "image", "banners");
  if (image.error) return fail({ image: image.error });
  const result = await saveBanner(actor, id, raw, { imageKey: image.key });
  return finish(result, safeLocale(locale), id, "/cms/promotions/banners");
}
