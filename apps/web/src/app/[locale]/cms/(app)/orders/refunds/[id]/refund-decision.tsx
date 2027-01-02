"use client";

import { Check, RotateCcw, Search, X } from "lucide-react";
import { useActionState, useState } from "react";

import { fileCls, inputCls } from "@/components/cms/control";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import type { RefundStatusCode } from "@/lib/orders/refund";

type FormAction = (state: FormState, fd: FormData) => Promise<FormState>;

const ERRORS = [
  "forbidden",
  "threshold",
  "stale",
  "noteRequired",
  "orderBusy",
  "alreadyRefunded",
  "proofRequired",
  "image",
  "failed",
] as const;

function DecisionError({ state, locale }: { state: FormState; locale: Locale }) {
  if (state.status !== "error") return null;
  const key = ERRORS.find((k) => k === state.errors._form) ?? "failed";
  return (
    <p role="alert" className="text-[13px] leading-5 text-peach">
      {createTranslator(locale)(`cms.refund.errors.${key}`)}
    </p>
  );
}

/** Tombol keputusan sesuai status & izin; server tetap mengecek ulang semuanya. */
export function RefundDecision({
  locale,
  status,
  transfer,
  amount,
  canDecide,
  canPay,
  onReview,
  onApprove,
  onReject,
  onPay,
}: {
  locale: Locale;
  status: RefundStatusCode;
  transfer: boolean;
  amount: string;
  canDecide: boolean;
  canPay: boolean;
  onReview: () => Promise<FormState>;
  onApprove: FormAction;
  onReject: FormAction;
  onPay: FormAction;
}) {
  const t = createTranslator(locale);
  const [panel, setPanel] = useState<"approve" | "reject" | null>(null);
  const [reviewState, review, reviewing] = useActionState(onReview, INITIAL_FORM_STATE);
  const [approveState, approve, approving] = useActionState(onApprove, INITIAL_FORM_STATE);
  const [rejectState, reject, rejecting] = useActionState(onReject, INITIAL_FORM_STATE);
  const [payState, pay, paying] = useActionState(onPay, INITIAL_FORM_STATE);
  const saving = t("cms.form.saving");
  const input = inputCls(false, "py-2.5 leading-6");

  if (status === "REFUNDED") return null;
  if (status === "APPROVED") {
    return canPay ? (
      <form
        action={pay}
        data-testid="refund-pay-form"
        className="space-y-3 border border-volt bg-graphite p-4"
      >
        <h3 className="font-semibold">{t("cms.refund.payTitle", { amount })}</h3>
        <p className="text-[13px] text-fog">{t("cms.refund.payHint")}</p>
        <label className="block text-[13px]">
          <span className="mb-1.5 block font-medium">{t("cms.refund.proof")}</span>
          <input
            type="file"
            name="proof"
            accept="image/png,image/jpeg,image/webp"
            className={fileCls}
          />
        </label>
        <DecisionError state={payState} locale={locale} />
        <Button type="submit" size="sm" loading={paying} loadingLabel={saving}>
          {t("cms.refund.paySubmit")}
        </Button>
      </form>
    ) : (
      <p className="border border-steel bg-graphite p-4 text-[14px]">
        {t("cms.refund.waitFinance")}
      </p>
    );
  }
  if (!canDecide) return null;
  if (status === "REJECTED") {
    return (
      <form action={review} className="space-y-3">
        <Button type="submit" variant="secondary" size="sm" loading={reviewing}>
          <RotateCcw size={15} aria-hidden="true" />
          {t("cms.refund.reopen")}
        </Button>
        <DecisionError state={reviewState} locale={locale} />
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {status === "REQUESTED" ? (
          <form action={review}>
            <Button type="submit" variant="secondary" size="sm" loading={reviewing}>
              <Search size={15} aria-hidden="true" />
              {t("cms.refund.review")}
            </Button>
          </form>
        ) : null}
        <Button
          type="button"
          size="sm"
          data-testid="refund-approve-open"
          onClick={() => setPanel("approve")}
        >
          <Check size={15} aria-hidden="true" />
          {t("cms.refund.approve")}
        </Button>
        <Button
          type="button"
          variant="danger"
          size="sm"
          data-testid="refund-reject-open"
          onClick={() => setPanel("reject")}
        >
          <X size={15} aria-hidden="true" />
          {t("cms.refund.reject")}
        </Button>
      </div>
      <DecisionError state={reviewState} locale={locale} />

      {panel === "approve" ? (
        <form
          key="approve"
          action={approve}
          data-testid="refund-approve-form"
          className="space-y-3 border border-volt bg-graphite p-4"
        >
          <p className="text-[14px]">
            {t(transfer ? "cms.refund.approveTransfer" : "cms.refund.approveBalance", { amount })}
          </p>
          <label className="block text-[13px]">
            <span className="mb-1.5 block font-medium">{t("cms.refund.noteOptional")}</span>
            <textarea name="note" rows={2} maxLength={500} className={input} />
          </label>
          <DecisionError state={approveState} locale={locale} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={approving} loadingLabel={saving}>
              {t("cms.refund.approveSubmit")}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setPanel(null)}>
              {t("cms.form.discard")}
            </Button>
          </div>
        </form>
      ) : null}
      {panel === "reject" ? (
        <form
          key="reject"
          action={reject}
          data-testid="refund-reject-form"
          className="space-y-3 border border-peach bg-graphite p-4"
        >
          <label className="block text-[13px]">
            <span className="mb-1.5 block font-medium">{t("cms.refund.noteRequired")}</span>
            <textarea name="note" rows={2} maxLength={500} required className={input} />
          </label>
          <DecisionError state={rejectState} locale={locale} />
          <div className="flex gap-2">
            <Button
              type="submit"
              variant="danger-solid"
              size="sm"
              loading={rejecting}
              loadingLabel={saving}
            >
              {t("cms.refund.rejectSubmit")}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setPanel(null)}>
              {t("cms.form.discard")}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
