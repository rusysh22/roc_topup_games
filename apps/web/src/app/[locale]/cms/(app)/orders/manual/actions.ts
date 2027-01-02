"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import type { ManualTaskStatus } from "@/generated/prisma/enums";
import { fail, safeLocale, uploadImage } from "@/server/cms-actions";
import { actionActor } from "@/server/cms-auth";
import { updateCmsManualTaskStatus } from "@/server/cms/fulfillment-actions";
import { PaymentIncompleteError } from "@/server/orders/paid";
import { ForbiddenError } from "@/server/policy";

const VALID_STATUSES: readonly ManualTaskStatus[] = [
  "WAITING",
  "IN_PROGRESS",
  "ON_HOLD",
  "DONE",
  "FAILED",
];

export async function moveManualTaskAction(
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const taskId = String(fd.get("taskId") ?? "").trim();
  const toStatus = String(fd.get("toStatus") ?? "").trim() as ManualTaskStatus;
  if (!taskId || !VALID_STATUSES.includes(toStatus)) {
    return fail({ _form: "invalid" });
  }

  let proofKey: string | undefined;
  if (toStatus === "DONE") {
    const up = await uploadImage(fd, "proof", "proofs");
    if (up.error) return fail({ proof: up.error });
    proofKey = up.key || String(fd.get("existingProofKey") ?? "").trim() || undefined;
    if (!proofKey) return fail({ proof: "required" });
  }

  try {
    const res = await updateCmsManualTaskStatus(actor, taskId, {
      toStatus,
      notes: String(fd.get("notes") ?? ""),
      proofKey,
    });
    if (!res.ok) return fail({ proof: res.error });
    const loc = safeLocale(locale);
    revalidatePath(`/${loc}/cms/orders/manual`, "page");
    revalidatePath(`/${loc}/cms/orders`, "page");
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof PaymentIncompleteError) return fail({ _form: "paymentIncomplete" });
    return fail({ _form: "failed" });
  }
}
