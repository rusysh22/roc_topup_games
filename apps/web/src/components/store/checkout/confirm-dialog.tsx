"use client";

import { Info, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { IconTile, type IconTone } from "@/components/ui/icon-tile";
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
  | "weeklyLimit"
  | "loginRequired"
  | "gatewayDown"
  | "pin"
  | "failed";

/** Baris ringkasan: ikon berwarna | label | nilai rata kanan (feedback R9). */
export type ConfirmRow = {
  key: string;
  label: string;
  value: ReactNode;
  /** Baris kecil di bawah nilai, mis. ID akun. */
  sub?: ReactNode;
  icon: ReactNode;
  tone?: IconTone;
  /** Nilai berwarna hijau (potongan). */
  positive?: boolean;
};

export function ConfirmDialog({
  open,
  hero,
  rows,
  total,
  originalTotal = null,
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
  /** Kartu atas: sampul game + item yang dibeli. */
  hero?: ReactNode;
  rows: ConfirmRow[];
  total: bigint;
  /** Total sebelum potongan (R12) — dicoret kecil di atas total. */
  originalTotal?: bigint | null;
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
    submit === "weeklyLimit" ||
    submit === "loginRequired" ||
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
              : submit === "weeklyLimit" || submit === "loginRequired"
                ? t(`checkout.confirm.${submit}`)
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
      {hero}

      <dl className="mt-3 divide-y divide-steel border-y border-steel" data-testid="confirm-rows">
        {rows.map((r) => (
          <div
            key={r.key}
            className="grid grid-cols-[28px_minmax(0,auto)_minmax(0,1fr)] items-center gap-x-3 py-2.5 text-[14px]"
          >
            <IconTile tone={r.tone} size="sm">
              {r.icon}
            </IconTile>
            <dt className="text-fog">{r.label}</dt>
            <dd
              className={
                "min-w-0 text-right font-semibold break-words" + (r.positive ? " text-success" : "")
              }
            >
              <span className="inline-flex max-w-full items-center justify-end gap-2">
                {r.value}
              </span>
              {r.sub ? (
                <span className="block text-[12px] leading-4 font-normal text-fog">{r.sub}</span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex items-center justify-between gap-4 border border-volt/40 bg-volt-tint px-3.5 py-3">
        <span className="text-[13px] font-semibold text-fog uppercase">
          {t("checkout.summary.total")}
        </span>
        <span className="flex flex-col items-end">
          {originalTotal !== null && originalTotal > total ? (
            <s className="num text-[13px] leading-4 text-fog decoration-peach/80">
              <span className="sr-only">{t("checkout.summary.originalPrice")} </span>
              {formatMoney(originalTotal, locale)}
            </s>
          ) : null}
          <span className="num text-[24px] leading-7 font-bold text-volt">
            {formatMoney(total, locale)}
          </span>
        </span>
      </div>

      <p className="mt-3 flex items-start gap-2 text-[13px] leading-5 text-warning">
        <ShieldAlert size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 flex-none" />
        {t("checkout.confirm.checkId")}
      </p>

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
