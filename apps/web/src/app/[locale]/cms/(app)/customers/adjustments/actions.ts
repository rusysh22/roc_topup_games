"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { NotFoundError } from "@/server/catalog/common";
import { fail, safeLocale } from "@/server/cms-actions";
import { actionActor } from "@/server/cms-auth";
import { ForbiddenError } from "@/server/policy";
import {
  InsufficientBalanceError,
  reviewWalletAdjustment,
  SelfApprovalError,
} from "@/server/wallet/ledger";

export async function reviewAdjustmentAction(
  requestId: string,
  decision: "APPROVED" | "REJECTED",
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const reviewNote = String(fd.get("reviewNote") ?? "").trim();

  try {
    await reviewWalletAdjustment(actor, requestId, { decision, reviewNote });
    const loc = safeLocale(locale);
    revalidatePath(`/${loc}/cms/customers/adjustments`, "page");
    revalidatePath(`/${loc}/cms/customers`, "page");
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof SelfApprovalError) return fail({ _form: "selfApproval" });
    if (err instanceof InsufficientBalanceError) return fail({ _form: "insufficientBalance" });
    if (err instanceof NotFoundError) return fail({ _form: "notFound" });
    return fail({ _form: "failed" });
  }
}
