"use server";

import type { FormState } from "@/components/cms/form-state";
import { saveGame } from "@/server/catalog/games";
import { gameInput } from "@/server/catalog/schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale, uploadImage } from "@/server/cms-actions";
import { fieldErrors } from "@/server/catalog/schemas";

export async function saveGameAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  // Validasi dulu agar gambar tidak tersimpan untuk isian yang ditolak.
  const pre = gameInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const cover = await uploadImage(fd, "cover", "games");
  const icon = await uploadImage(fd, "icon", "games");
  if (cover.error || icon.error) {
    return fail({
      ...(cover.error && { cover: cover.error }),
      ...(icon.error && { icon: icon.error }),
    });
  }
  const result = await saveGame(actor, id, raw, { coverKey: cover.key, iconKey: icon.key });
  return finish(result, safeLocale(locale), id, "/cms/catalog/games");
}
