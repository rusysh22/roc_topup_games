"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { isValidEmail, normalizePhoneIntl } from "@/lib/checkout/account";
import { NotFoundError } from "@/server/catalog/common";
import { CustomerConflictError, updateCmsCustomer } from "@/server/cms/customers";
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

/** Edit profil pelanggan (nama, email, WhatsApp, level) — feedback klien, OI-18. */
export async function editCustomerAction(
  userId: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const name = String(fd.get("name") ?? "").trim();
  const email = String(fd.get("email") ?? "")
    .trim()
    .toLowerCase();
  const rawPhone = String(fd.get("phone") ?? "").trim();
  const cc = String(fd.get("cc") ?? "62");
  const tier = String(fd.get("tier") ?? "");
  if (name.length < 2 || name.length > 60) return fail({ name: "required" });
  if (!isValidEmail(email)) return fail({ email: "email" });
  let phone = "";
  if (rawPhone) {
    const n = normalizePhoneIntl(cc, rawPhone);
    if (!n) return fail({ phone: "phone" });
    phone = n;
  }
  try {
    await updateCmsCustomer(actor, userId, { name, email, phone, tier });
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    if (err instanceof NotFoundError) return fail({ _form: "notFound" });
    if (err instanceof CustomerConflictError) return fail({ [err.field]: "taken" });
    return fail({ _form: "failed" });
  }
  const loc = safeLocale(locale);
  revalidatePath(`/${loc}/cms/customers/${userId}`, "page");
  revalidatePath(`/${loc}/cms/customers`, "page");
  return { status: "saved", errors: {}, at: Date.now() };
}
