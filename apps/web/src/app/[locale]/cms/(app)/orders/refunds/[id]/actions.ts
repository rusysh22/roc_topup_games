"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { fail, safeLocale, uploadImage } from "@/server/cms-actions";
import { actionActor } from "@/server/cms-auth";
import type { Actor } from "@/server/audit";
import { ForbiddenError } from "@/server/policy";
import {
  approveRefundRequest,
  payRefundRequest,
  RefundReviewError,
  rejectRefundRequest,
  startRefundReview,
} from "@/server/refunds/service";
import { RefundThresholdError } from "@/server/wallet/refund";

/** Error layanan → kunci `cms.refund.errors.*`. */
const ERROR_KEY: Record<RefundReviewError["code"], string> = {
  STALE: "stale",
  NOTE_REQUIRED: "noteRequired",
  ORDER_BUSY: "orderBusy",
  ALREADY_REFUNDED: "alreadyRefunded",
  PROOF_REQUIRED: "proofRequired",
};

async function run(locale: string, work: (actor: Actor) => Promise<unknown>): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  try {
    await work(actor);
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof RefundThresholdError) return fail({ _form: "threshold" });
    if (err instanceof RefundReviewError) return fail({ _form: ERROR_KEY[err.code] });
    return fail({ _form: "failed" });
  }
  // Layout ikut: angka tunggu di menu.
  revalidatePath(`/${safeLocale(locale)}/cms`, "layout");
  return { status: "saved", errors: {}, at: Date.now() };
}

const noteOf = (fd: FormData) => String(fd.get("note") ?? "");

export async function reviewRefundAction(id: string, locale: string): Promise<FormState> {
  return run(locale, (actor) => startRefundReview(actor, id));
}

export async function approveRefundAction(
  id: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  return run(locale, (actor) => approveRefundRequest(actor, id, noteOf(fd)));
}

export async function rejectRefundAction(
  id: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  return run(locale, (actor) => rejectRefundRequest(actor, id, noteOf(fd)));
}

export async function payRefundAction(
  id: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  if (!(await actionActor())) return fail({ _form: "forbidden" });
  const up = await uploadImage(fd, "proof", "proofs");
  if (up.error) return fail({ _form: "image" });
  return run(locale, (actor) => payRefundRequest(actor, id, up.key ?? ""));
}
