"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { NotFoundError } from "@/server/catalog/common";
import { fail, safeLocale } from "@/server/cms-actions";
import { actionActor } from "@/server/cms-auth";
import { ForbiddenError } from "@/server/policy";
import { InvalidWalletAmountError, requestWalletAdjustment } from "@/server/wallet/ledger";

export async function requestAdjustAction(
  userId: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });

  const rawAmount = String(fd.get("amount") ?? "")
    .trim()
    .replace(/[.\s]/g, "");
  const reason = String(fd.get("reason") ?? "").trim();

  if (!/^-?\d{1,12}$/.test(rawAmount)) return fail({ amount: "money" });
  const amount = BigInt(rawAmount);
  if (amount === 0n) return fail({ amount: "range" });
  if (!reason) return fail({ reason: "required" });

  try {
    await requestWalletAdjustment(actor, { userId, amount, reason });
    const loc = safeLocale(locale);
    revalidatePath(`/${loc}/cms/customers/${userId}`, "page");
    revalidatePath(`/${loc}/cms/customers/adjustments`, "page");
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof NotFoundError) return fail({ _form: "notFound" });
    if (err instanceof InvalidWalletAmountError) return fail({ amount: "range" });
    return fail({ _form: "failed" });
  }
}
