"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { TIERS } from "@/server/catalog/pricing";
import { saveSku, setSkusActive } from "@/server/catalog/skus";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";

/** "7,5" / "7.5" → 750 bp. Teks tidak valid diteruskan apa adanya agar Zod menolaknya. */
function pctToBp(text: string | undefined): string | number {
  const clean = (text ?? "").replace(",", ".").trim();
  if (clean === "") return 0;
  const n = Number(clean);
  return Number.isFinite(n) ? Math.round(n * 100) : clean;
}

/** FormData datar (`tiers.0.price`, …) → input `skuInput` dengan array `tiers`. */
function skuRaw(fd: FormData): Record<string, unknown> {
  const raw = formObject(fd);
  return {
    ...raw,
    tiers: TIERS.map((tier, i) => ({
      tier,
      price: raw[`tiers.${i}.price`] || "0",
      markupBp: pctToBp(raw[`tiers.${i}.markupPct`]),
      markupFlat: raw[`tiers.${i}.markupFlat`] || "0",
    })),
  };
}

export async function saveSkuAction(
  id: string | null,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const result = await saveSku(actor, id, skuRaw(fd));
  return finish(result, safeLocale(locale), id, "/cms/catalog/skus");
}

/** Aksi massal ListPage: aktifkan / nonaktifkan SKU terpilih. */
export async function bulkSkuActiveAction(
  locale: string,
  active: boolean,
  fd: FormData,
): Promise<void> {
  const actor = await actionActor();
  if (!actor) return;
  const ids = fd.getAll("ids").filter((v): v is string => typeof v === "string");
  await setSkusActive(actor, ids, active);
  revalidatePath(`/${safeLocale(locale)}`, "layout");
}
