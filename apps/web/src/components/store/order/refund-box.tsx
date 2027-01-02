"use client";

import { Check, ExternalLink, ImagePlus, MessageSquare, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Button, buttonClasses } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";
import { formatDateTimeShortWib, formatMoney } from "@/lib/format";
import { shrinkImage } from "@/lib/image-shrink";
import { REFUND_NOTE_MAX, refundReasonsFor, type RefundReasonCode } from "@/lib/orders/refund";
import { localePath } from "@/lib/routes";
import type { PublicOrderView } from "@/server/orders/queries";

const FIELD_ERRORS = [
  "NOTE_REQUIRED",
  "PAYOUT_REQUIRED",
  "PAYOUT_NUMBER",
  "PHONE_MISMATCH",
  "EMAIL_MISMATCH",
  "ALREADY_REQUESTED",
  "NOT_ELIGIBLE",
  "RATE_LIMITED",
] as const;
type RefundErrorKey = (typeof FIELD_ERRORS)[number] | "reason" | "image" | "generic";

function errorKey(code: string | undefined): RefundErrorKey {
  if (code === "TOO_LARGE" || code === "BAD_TYPE" || code === "EMPTY") return "image";
  if (code === "INVALID_REASON") return "reason";
  return FIELD_ERRORS.find((k) => k === code) ?? "generic";
}

/** Refund di halaman pesanan (D-068): ajakan → formulir → status. */
export function RefundBox({
  order,
  token,
  locale,
  onSubmitted,
}: {
  order: PublicOrderView;
  token: string;
  locale: Locale;
  onSubmitted: (order: PublicOrderView) => void;
}) {
  const t = createTranslator(locale);
  const [open, setOpen] = useState(false);

  if (order.refund) return <RefundStatusCard order={order} locale={locale} />;
  if (!order.canRequestRefund) return null;
  if (open) {
    return (
      <RefundForm
        order={order}
        token={token}
        locale={locale}
        onCancel={() => setOpen(false)}
        onSubmitted={onSubmitted}
      />
    );
  }
  return (
    <section
      data-testid="refund-offer"
      className="flex flex-wrap items-center justify-between gap-3 border border-steel bg-carbon p-5"
    >
      <div className="min-w-0 flex-1 basis-60">
        <h2 className="text-[14px] font-semibold">{t("order.refund.askTitle")}</h2>
        <p className="mt-0.5 text-[13px] leading-5 text-fog">
          {t("order.refund.askNote")}
          {order.refundUntil
            ? ` ${t("order.refund.askUntil", {
                date: formatDateTimeShortWib(new Date(order.refundUntil), locale),
              })}`
            : null}
        </p>
      </div>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        data-testid="refund-open"
        onClick={() => setOpen(true)}
      >
        <RotateCcw size={15} aria-hidden="true" />
        {t("order.refund.cta")}
      </Button>
    </section>
  );
}

function RefundForm({
  order,
  token,
  locale,
  onCancel,
  onSubmitted,
}: {
  order: PublicOrderView;
  token: string;
  locale: Locale;
  onCancel: () => void;
  onSubmitted: (order: PublicOrderView) => void;
}) {
  const t = createTranslator(locale);
  const [reason, setReason] = useState<RefundReasonCode | null>(null);
  const [note, setNote] = useState("");
  const [evidence, setEvidence] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RefundErrorKey | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const transfer = order.refundDestination === "TRANSFER";

  useEffect(() => headingRef.current?.focus(), []);
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    const small = await shrinkImage(file);
    if (!small) {
      setError("image");
      return;
    }
    setEvidence(small);
    setPreview(URL.createObjectURL(small));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason) {
      setError("reason");
      return;
    }
    if (reason === "OTHER" && !note.trim()) {
      setError("NOTE_REQUIRED");
      return;
    }
    const fd = new FormData(event.currentTarget);
    fd.set("token", token);
    fd.set("reason", reason);
    fd.set("note", note);
    fd.delete("evidence");
    if (evidence) fd.set("evidence", evidence);
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.invoice)}/refund`, {
        method: "POST",
        body: fd,
      });
      const data = (await res.json().catch(() => null)) as {
        code?: string;
        order?: PublicOrderView | null;
      } | null;
      if (res.ok && data?.order) {
        onSubmitted(data.order);
        return;
      }
      setError(errorKey(data?.code));
    } catch {
      setError("generic");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      data-testid="refund-form"
      className="animate-[open-mid_260ms_var(--ease-out)_both] space-y-5 border border-steel bg-carbon p-5"
    >
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="t-h3 outline-none">
          {t("order.refund.formTitle")}
        </h2>
        <p className="mt-1 text-[13px] leading-5 text-fog">
          {t("order.refund.amount")}{" "}
          <b className="num text-bone">{formatMoney(BigInt(order.total), locale)}</b>
          {transfer ? null : `. ${t("order.refund.toBalance")}`}
        </p>
      </div>

      <fieldset>
        <legend className="mb-2 text-[13px] font-medium">{t("order.refund.reasonLabel")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {refundReasonsFor(order.status).map((code) => (
            <label
              key={code}
              className={cx(
                "relative flex min-h-11 cursor-pointer items-center gap-2.5 border px-3 py-2 text-[14px] leading-5 transition-colors duration-[140ms] has-focus-visible:outline-2 has-focus-visible:outline-volt",
                reason === code
                  ? "border-volt bg-volt-tint text-bone"
                  : "border-steel text-fog hover:border-bone hover:text-bone",
              )}
            >
              <input
                type="radio"
                name="reasonChoice"
                value={code}
                checked={reason === code}
                onChange={() => {
                  setReason(code);
                  setError(null);
                }}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={cx(
                  "grid size-4 shrink-0 place-items-center border",
                  reason === code ? "border-volt bg-volt text-volt-ink" : "border-steel",
                )}
              >
                {reason === code ? <Check size={12} strokeWidth={3} /> : null}
              </span>
              {t(`order.refund.reasons.${code}`)}
            </label>
          ))}
        </div>
        {reason === "WRONG_ID" ? (
          <p className="mt-2 text-[13px] leading-5 text-warning">{t("order.refund.wrongIdHint")}</p>
        ) : null}
      </fieldset>

      <div>
        <label htmlFor="refund-note" className="mb-2 block text-[13px] font-medium">
          {t("order.refund.noteLabel")}
          {reason === "OTHER" ? null : (
            <span className="font-normal text-fog"> ({t("order.refund.optional")})</span>
          )}
        </label>
        <textarea
          id="refund-note"
          rows={3}
          maxLength={REFUND_NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("order.refund.notePlaceholder")}
          className="w-full border border-steel bg-void p-3 text-[14px] text-bone outline-none placeholder:text-ash focus:border-volt"
        />
      </div>

      <div className="relative">
        <p className="text-[13px] font-medium">
          {t("order.refund.evidenceLabel")}
          <span className="font-normal text-fog"> ({t("order.refund.optional")})</span>
        </p>
        <p className="mt-0.5 mb-2 text-[13px] leading-5 text-fog">
          {t("order.refund.evidenceHint")}
        </p>
        <input
          ref={fileRef}
          id="refund-evidence"
          name="evidence"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label={t("order.refund.evidenceLabel")}
          data-testid="refund-evidence"
          onChange={(e) => void pick(e.target.files?.[0])}
          className="sr-only"
          tabIndex={-1}
        />
        <div className="flex items-center gap-3">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt={t("order.refund.evidenceLabel")}
              className="size-16 border border-steel object-cover"
            />
          ) : null}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus size={16} aria-hidden="true" />
            {t(preview ? "order.refund.evidenceChange" : "order.refund.evidencePick")}
          </Button>
        </div>
      </div>

      {transfer ? (
        <fieldset className="border-t border-steel pt-4">
          <legend className="sr-only">{t("order.refund.payoutTitle")}</legend>
          <p aria-hidden="true" className="mb-3 text-[14px] font-semibold">
            {t("order.refund.payoutTitle")}
          </p>
          <div className="grid grid-cols-2 gap-3 max-[600px]:grid-cols-1">
            <TextField
              name="payoutChannel"
              label={t("order.refund.payoutChannel")}
              placeholder={t("order.refund.payoutChannelPlaceholder")}
              maxLength={60}
              required
            />
            <TextField
              name="payoutNumber"
              label={t("order.refund.payoutNumber")}
              inputMode="numeric"
              autoComplete="off"
              maxLength={30}
              required
            />
            <TextField
              name="payoutName"
              label={t("order.refund.payoutName")}
              autoComplete="name"
              maxLength={100}
              required
            />
            {order.refundProof === "PHONE" ? (
              <TextField
                name="phone"
                label={t("order.refund.phoneLabel")}
                hint={t("order.refund.phoneHint")}
                type="tel"
                autoComplete="tel"
                maxLength={24}
                required
              />
            ) : (
              <TextField
                name="email"
                label={t("order.refund.emailLabel")}
                hint={t("order.refund.phoneHint")}
                type="email"
                autoComplete="email"
                maxLength={254}
                required
              />
            )}
          </div>
        </fieldset>
      ) : null}

      {error ? (
        <p role="alert" data-testid="refund-error" className="text-[13px] leading-5 text-peach">
          {t(`order.refund.errors.${error}`)}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          data-testid="refund-submit"
          loading={busy}
          loadingLabel={t("order.refund.submitting")}
        >
          {t("order.refund.submit")}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
          {t("order.refund.cancel")}
        </Button>
      </div>
    </form>
  );
}

function RefundStatusCard({ order, locale }: { order: PublicOrderView; locale: Locale }) {
  const t = createTranslator(locale);
  const refund = order.refund!;
  const rejected = refund.status === "REJECTED";
  // Refund ke saldo cair saat disetujui, jadi langkah "Disetujui" hanya ada untuk transfer.
  const steps = rejected
    ? (["REQUESTED", "REVIEWING", "REJECTED"] as const)
    : refund.destination === "TRANSFER"
      ? (["REQUESTED", "REVIEWING", "APPROVED", "REFUNDED"] as const)
      : (["REQUESTED", "REVIEWING", "REFUNDED"] as const);
  const current = (steps as readonly string[]).indexOf(refund.status);
  const finished = refund.status === "REFUNDED";

  return (
    <section
      data-testid="refund-status"
      data-status={refund.status}
      className="border border-steel bg-carbon p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="t-h3">{t("order.refund.statusTitle")}</h2>
        <b className="num text-[16px]">{formatMoney(BigInt(order.total), locale)}</b>
      </div>
      <ol className="mt-4 flex gap-2">
        {steps.map((step, i) => {
          const reached = i <= current;
          const tone = !reached
            ? "bg-steel"
            : step === "REJECTED"
              ? "bg-peach"
              : finished
                ? "bg-success"
                : "bg-volt";
          return (
            <li
              key={step}
              aria-current={i === current ? "step" : undefined}
              className="min-w-0 flex-1"
            >
              <span aria-hidden="true" className={cx("block h-1", tone)} />
              <span
                className={cx(
                  "mt-2 flex items-start gap-1 text-[12px] leading-4",
                  i === current ? "font-semibold text-bone" : "text-fog",
                )}
              >
                {step === "REJECTED" ? (
                  <X size={14} className="shrink-0 text-peach" aria-hidden="true" />
                ) : i < current || finished ? (
                  <Check
                    size={14}
                    strokeWidth={2.5}
                    className={cx("shrink-0", finished ? "text-success" : "text-volt")}
                    aria-hidden="true"
                  />
                ) : null}
                {t(`order.refund.status.${step}`)}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-[14px] leading-6">{t(`order.refund.message.${refund.status}`)}</p>
      {refund.reviewNote ? (
        <p className="mt-3 border border-steel bg-graphite px-3 py-2 text-[13px] leading-5">
          <span className="block text-[12px] text-fog">{t("order.refund.storeNote")}</span>
          {refund.reviewNote}
        </p>
      ) : null}
      <dl className="mt-4 space-y-1.5 border-t border-steel pt-3 text-[13px] leading-5">
        <div className="flex justify-between gap-4">
          <dt className="text-fog">{t("order.refund.reasonLabel")}</dt>
          <dd>{t(`order.refund.reasons.${refund.reason}`)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-fog">{t("order.refund.destination")}</dt>
          <dd className="num text-right">
            {refund.destination === "BALANCE" ? t("order.refund.balance") : refund.payout || "–"}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-fog">{t(`order.refund.status.${refund.status}`)}</dt>
          <dd className="num">
            {formatDateTimeShortWib(
              new Date(refund.status === "REQUESTED" ? refund.createdAt : refund.updatedAt),
              locale,
            )}
          </dd>
        </div>
      </dl>
      {rejected || refund.proofUrl ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {refund.proofUrl ? (
            <a
              href={refund.proofUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              <ExternalLink size={15} aria-hidden="true" />
              {t("order.refund.viewProof")}
            </a>
          ) : null}
          {rejected ? (
            <Link
              href={localePath(locale, `/contact?invoice=${encodeURIComponent(order.invoice)}`)}
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              <MessageSquare size={15} aria-hidden="true" />
              {t("order.contactCs")}
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
