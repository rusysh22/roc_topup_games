"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { FieldError } from "@/server/catalog/common";
import { fail, safeLocale, uploadImage } from "@/server/cms-actions";
import { actionActor } from "@/server/cms-auth";
import {
  markCmsOrderManualSuccess,
  releaseCmsOrderHold,
  retryCmsOrderFulfillment,
  switchCmsOrderSupplier,
} from "@/server/cms/fulfillment-actions";
import { PaymentIncompleteError } from "@/server/orders/paid";
import { ForbiddenError } from "@/server/policy";
import {
  refundOrderManual,
  refundOrderToBalance,
  RefundNotEligibleError,
  RefundThresholdError,
} from "@/server/wallet/refund";

function revalidateOrder(locale: string, orderId: string) {
  const loc = safeLocale(locale);
  revalidatePath(`/${loc}/cms/orders`, "page");
  revalidatePath(`/${loc}/cms/orders/action`, "page");
  revalidatePath(`/${loc}/cms/orders/manual`, "page");
  revalidatePath(`/${loc}/cms/orders/${orderId}`, "page");
}

export async function retryOrderAction(orderId: string, locale: string): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  try {
    const out = await retryCmsOrderFulfillment(actor, orderId);
    revalidateOrder(locale, orderId);
    if (out.status === "ALREADY_PENDING") return fail({ _form: "stillProcessing" });
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof PaymentIncompleteError) return fail({ _form: "paymentIncomplete" });
    return fail({ _form: "failed" });
  }
}

export async function releaseOrderHoldAction(orderId: string, locale: string): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  try {
    await releaseCmsOrderHold(actor, orderId);
    revalidateOrder(locale, orderId);
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof PaymentIncompleteError) return fail({ _form: "paymentIncomplete" });
    return fail({ _form: "failed" });
  }
}

export async function switchSupplierAction(
  orderId: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const supplierId = String(fd.get("supplierId") ?? "").trim();
  if (!supplierId) return fail({ supplierId: "required" });
  try {
    const out = await switchCmsOrderSupplier(actor, orderId, supplierId);
    revalidateOrder(locale, orderId);
    if (out.status === "ALREADY_PENDING") return fail({ _form: "stillProcessing" });
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof FieldError) return fail(err.errors);
    if (err instanceof PaymentIncompleteError) return fail({ _form: "paymentIncomplete" });
    return fail({ _form: "failed" });
  }
}

export async function markOrderManualSuccessAction(
  orderId: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const up = await uploadImage(fd, "proof", "proofs");
  if (up.error) return fail({ proof: up.error });
  const proofKey = up.key ?? String(fd.get("existingProofKey") ?? "").trim();
  if (!proofKey) return fail({ proof: "required" });

  try {
    const res = await markCmsOrderManualSuccess(actor, orderId, {
      proofKey,
      notes: String(fd.get("notes") ?? ""),
    });
    if (!res.ok) return fail({ proof: res.error });
    revalidateOrder(locale, orderId);
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof PaymentIncompleteError) return fail({ _form: "paymentIncomplete" });
    return fail({ _form: "failed" });
  }
}

export async function refundOrderBalanceAction(
  orderId: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const reason = String(fd.get("reason") ?? "").trim();
  if (!reason) return fail({ reason: "required" });

  try {
    await refundOrderToBalance(actor, orderId, reason);
    revalidateOrder(locale, orderId);
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof RefundThresholdError) return fail({ _form: "refundThreshold" });
    if (err instanceof RefundNotEligibleError) return fail({ _form: err.code.toLowerCase() });
    return fail({ _form: "failed" });
  }
}

export async function refundOrderManualAction(
  orderId: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const reason = String(fd.get("reason") ?? "").trim();
  if (!reason) return fail({ reason: "required" });

  const up = await uploadImage(fd, "proof", "proofs");
  if (up.error) return fail({ proof: up.error });

  try {
    await refundOrderManual(actor, orderId, { reason, proofKey: up.key ?? undefined });
    revalidateOrder(locale, orderId);
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof RefundNotEligibleError) return fail({ _form: err.code.toLowerCase() });
    return fail({ _form: "failed" });
  }
}
