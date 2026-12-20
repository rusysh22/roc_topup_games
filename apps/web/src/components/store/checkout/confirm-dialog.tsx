"use client";

import { Info } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { createTranslator, type Locale } from "@/i18n";
import { contentLines } from "@/lib/checkout/content";
import { formatMoney } from "@/lib/format";

/**
 * Dialog konfirmasi (02 CHK-19, C16): ringkasan + "Pastikan ID benar" + 3 poin S&K produk dan
 * tautan ke teks lengkap + checkbox setuju (wajib untuk produk manual / tanpa cek ID).
 * Tombol "Bayar Rp…" → C17 saat memproses. Sampai Batch 05 server membalas NOT_IMPLEMENTED:
 * dialog menampilkan pesan jujur — tidak ada order, tidak ada tagihan, tidak ada sukses palsu.
 */

export type SubmitState =
  | "idle"
  | "sending"
  | "notReady"
  | "priceChanged"
  | "insufficientBalance"
  | "promoInvalid"
  | "rateLimited"
  | "blocked"
  | "gatewayDown"
  | "pin"
  | "failed";

export function ConfirmDialog({
  open,
  rows,
  total,
  terms,
  needsAgreement,
  agreed,
  submit,
  updatedTotal,
  promoErrorText,
  locale,
  onAgree,
  onClose,
  onPay,
  onShowTerms,
  pinSection,
  pinErrorText,
}: {
  open: boolean;
  rows: { label: string; value: string }[];
  total: bigint;
  /** Teks S&K produk dari CMS (baris = poin). */
  terms: string;
  needsAgreement: boolean;
  agreed: boolean;
  submit: SubmitState;
  updatedTotal?: bigint | null;
  promoErrorText?: string | null;
  locale: Locale;
  onAgree: (value: boolean) => void;
  onClose: () => void;
  onPay: () => void;
  onShowTerms: () => void;
  /** Isian PIN transaksi (bayar pakai saldo, D-039). */
  pinSection?: ReactNode;
  pinErrorText?: string | null;
}) {
  const t = createTranslator(locale);
  const points = contentLines(terms);
  const blocked = needsAgreement && !agreed;
  const done = submit === "notReady";
  const hasMessage =
    submit === "notReady" ||
    submit === "priceChanged" ||
    submit === "insufficientBalance" ||
    submit === "promoInvalid" ||
    submit === "rateLimited" ||
    submit === "blocked" ||
    submit === "gatewayDown" ||
    submit === "pin" ||
    submit === "failed";
  const messageText =
    submit === "priceChanged"
      ? t("checkout.confirm.priceChanged", {
          amount: formatMoney(updatedTotal ?? total, locale),
        })
      : submit === "insufficientBalance"
        ? t("checkout.confirm.insufficientBalance")
        : submit === "promoInvalid"
          ? (promoErrorText ?? t("checkout.promo.errors.GENERIC"))
          : submit === "rateLimited"
            ? t("checkout.confirm.rateLimited")
            : submit === "blocked"
              ? t("checkout.confirm.blocked")
              : submit === "pin"
                ? (pinErrorText ?? t("checkout.confirm.failed"))
                : submit === "gatewayDown"
                  ? t("checkout.confirm.gatewayDown")
                  : submit === "failed"
                    ? t("checkout.confirm.failed")
                    : t("checkout.confirm.notReady");

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("checkout.confirm.title")}
      closeLabel={t("common.close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {done ? t("common.close") : t("checkout.confirm.back")}
          </Button>
          {done ? null : (
            <Button
              onClick={onPay}
              disabled={blocked}
              loading={submit === "sending"}
              loadingLabel={t("checkout.confirm.paying")}
              data-testid="pay"
            >
              {t("checkout.confirm.pay", { amount: formatMoney(total, locale) })}
            </Button>
          )}
        </>
      }
    >
      <dl className="mt-1 divide-y divide-steel border-y border-steel">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between gap-4 py-2 text-[14px]">
            <dt className="text-fog">{r.label}</dt>
            <dd className="min-w-0 text-right font-medium break-words">{r.value}</dd>
          </div>
        ))}
        <div className="flex items-end justify-between gap-4 py-2.5">
          <dt className="text-fog">{t("checkout.summary.total")}</dt>
          <dd className="num text-[22px] leading-7 font-bold">{formatMoney(total, locale)}</dd>
        </div>
      </dl>

      <p className="mt-4 text-[14px] leading-[22px]">{t("checkout.confirm.checkId")}</p>

      {points.length > 0 ? (
        <div className="mt-4">
          <h3 className="t-micro text-fog">{t("checkout.confirm.terms")}</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] leading-5 text-fog">
            {points.slice(0, 3).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
          <button
            type="button"
            onClick={onShowTerms}
            className="mt-2 border-b border-current text-[13px] leading-5 text-bone hover:text-volt"
          >
            {t("checkout.confirm.termsMore")}
          </button>
        </div>
      ) : null}

      {pinSection}

      {needsAgreement ? (
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-[14px] leading-5">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => onAgree(e.target.checked)}
            className="mt-0.5 size-[18px] flex-none accent-volt"
          />
          {t("checkout.confirm.agree")}
        </label>
      ) : null}

      {hasMessage ? (
        <p
          role="status"
          data-testid="submit-result"
          className={
            submit === "notReady"
              ? "mt-4 flex gap-2.5 border border-steel bg-graphite px-3.5 py-3 text-[14px] leading-5"
              : "mt-4 flex gap-2.5 border border-peach px-3.5 py-3 text-[14px] leading-5 text-peach"
          }
        >
          <Info size={18} strokeWidth={1.5} aria-hidden="true" className="mt-px flex-none" />
          {messageText}
        </p>
      ) : null}
    </Dialog>
  );
}
