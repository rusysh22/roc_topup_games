"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";

import { Tag } from "@/components/ui/tag";
import { TextField } from "@/components/ui/text-field";
import { createTranslator, type Locale } from "@/i18n";
import type { FieldError } from "@/lib/checkout/account";
import { cx } from "@/lib/cx";
import type { CheckoutField } from "@/server/catalog/product";
import { contentLocale } from "@/i18n/config";

/**
 * Langkah 1 — data akun (02 CHK-01…03). Field dari skema CMS, validasi saat blur (CHK-02).
 * Cek ID: scanline di field (C3), kotak nickname membuka + efek ketik (C4), gagal → border
 * peach + goyang (C5). Tanpa cek ID (atau cek ID gangguan) → catatan + checkbox konfirmasi.
 */

export type IdCheck =
  | { status: "idle" | "checking" | "NOT_FOUND" | "UNSUPPORTED" | "UNAVAILABLE" | "RATE_LIMITED" }
  | { status: "FOUND"; nickname: string; sandbox: boolean };

/** Status yang membuat pembeli memakai konfirmasi manual (bukan diblokir). */
export function needsManualConfirm(idCheckSupported: boolean, check: IdCheck): boolean {
  return (
    !idCheckSupported ||
    check.status === "UNSUPPORTED" ||
    check.status === "UNAVAILABLE" ||
    check.status === "RATE_LIMITED"
  );
}

/**
 * C4 — efek ketik 18ms/karakter, maks 400ms total; reduced motion → langsung utuh.
 * Hanya dirender di klien (setelah cek ID), dan di-remount per teks lewat `key`.
 */
function Typewriter({ text }: { text: string }) {
  const [shown, setShown] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? text.length : 0,
  );
  useEffect(() => {
    if (shown >= text.length) return;
    const step = Math.min(18, 400 / text.length);
    const timers = [...text].map((_, i) =>
      window.setTimeout(() => setShown(i + 1), step * (i + 1)),
    );
    return () => timers.forEach(clearTimeout);
    // Hanya sekali per mount; `shown` sengaja tidak jadi dependensi (timer yang menaikkannya).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{text.slice(0, shown)}</span>
    </>
  );
}

export function AccountStep({
  fields,
  values,
  errors,
  touched,
  idCheckSupported,
  loginViaWhatsapp = false,
  check,
  manualConfirm,
  locale,
  onChange,
  onBlur,
  onManualConfirm,
}: {
  fields: CheckoutField[];
  values: Record<string, string>;
  errors: Record<string, FieldError>;
  touched: Record<string, boolean>;
  idCheckSupported: boolean;
  /** Game login (D-055): data login dikirim lewat WhatsApp setelah bayar. */
  loginViaWhatsapp?: boolean;
  check: IdCheck;
  manualConfirm: boolean;
  locale: Locale;
  onChange: (key: string, value: string) => void;
  onBlur: (key: string) => void;
  onManualConfirm: (value: boolean) => void;
}) {
  const t = createTranslator(locale);

  if (fields.length === 0) {
    return (
      <p data-testid="account-no-fields" className="text-[14px] text-fog">
        {t(loginViaWhatsapp ? "checkout.account.loginViaWhatsapp" : "checkout.account.noFields")}
      </p>
    );
  }

  const checking = check.status === "checking";
  const notFound = check.status === "NOT_FOUND";
  const found = check.status === "FOUND" ? check : null;
  const manual = needsManualConfirm(idCheckSupported, check);
  const firstKey = fields[0]!.key;

  const errorFor = (f: CheckoutField) => {
    const err = touched[f.key] ? errors[f.key] : undefined;
    return err
      ? t(`checkout.account.errors.${err}`, { label: f.label[contentLocale(locale)] })
      : undefined;
  };

  let status: { text: string; tone: "fog" | "peach" } | null = null;
  if (checking) status = { text: t("checkout.account.checking"), tone: "fog" };
  else if (notFound) status = { text: t("checkout.account.notFound"), tone: "peach" };
  else if (check.status === "UNAVAILABLE")
    status = { text: t("checkout.account.unavailable"), tone: "fog" };
  else if (check.status === "RATE_LIMITED")
    status = { text: t("checkout.account.rateLimited"), tone: "fog" };
  // Petunjuk "isi sesuai profil game" kini di ikon ⓘ label pertama (feedback R9).

  return (
    <div>
      <div
        className={cx(
          "grid gap-3 max-[600px]:grid-cols-1",
          fields.length === 2
            ? "grid-cols-[2fr_1fr]"
            : fields.length > 2
              ? "grid-cols-2"
              : "grid-cols-1",
        )}
      >
        {fields.map((f, index) => {
          const label = f.label[contentLocale(locale)];
          const error = errorFor(f);
          if (f.type === "select") {
            const id = `acc-${f.key}`;
            const invalid = Boolean(error);
            return (
              <div key={f.key}>
                <label htmlFor={id} className="mb-1.5 block text-[13px] leading-5 font-medium">
                  {label}
                  <span className="text-peach" aria-hidden="true">
                    {" "}
                    *
                  </span>
                </label>
                <div
                  className={cx(
                    "relative flex h-12 items-center border bg-graphite transition-colors duration-[140ms]",
                    invalid ? "border-peach" : "border-steel focus-within:border-bone",
                  )}
                >
                  <select
                    id={id}
                    required
                    value={values[f.key] ?? ""}
                    aria-invalid={invalid || undefined}
                    aria-describedby={invalid ? `${id}-err` : undefined}
                    onChange={(e) => onChange(f.key, e.target.value)}
                    onBlur={() => onBlur(f.key)}
                    className={cx(
                      "h-full w-full appearance-none bg-transparent pr-10 pl-3.5 outline-none",
                      !values[f.key] && "text-fog",
                    )}
                  >
                    <option value="" disabled>
                      {t("checkout.account.selectPlaceholder", { label })}
                    </option>
                    {f.options.map((o) => (
                      <option key={o} value={o} className="text-bone">
                        {o}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={18}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 text-fog"
                  />
                </div>
                {invalid ? (
                  <p
                    id={`${id}-err`}
                    role="alert"
                    className="mt-1.5 text-[13px] leading-5 text-peach"
                  >
                    {error}
                  </p>
                ) : null}
              </div>
            );
          }
          return (
            <TextField
              key={f.key}
              id={`acc-${f.key}`}
              label={label}
              required
              value={values[f.key] ?? ""}
              inputMode={f.type === "number" ? "numeric" : undefined}
              autoComplete="off"
              spellCheck={false}
              placeholder={
                f.placeholder ? t("checkout.account.example", { value: f.placeholder }) : undefined
              }
              error={error}
              hint={index === 0 ? t("checkout.account.hint") : undefined}
              // Gagal cek ID ditandai di field pertama (C5); pesannya di bawah grid.
              invalid={notFound && f.key === firstKey}
              checking={checking && index === 0}
              onChange={(e) => onChange(f.key, e.target.value)}
              onBlur={() => onBlur(f.key)}
            />
          );
        })}
      </div>

      {status ? (
        <p
          role={status.tone === "peach" ? "alert" : "status"}
          className={cx(
            "mt-1.5 text-[13px] leading-5",
            status.tone === "peach" ? "text-peach" : "text-fog",
          )}
        >
          {status.text}
        </p>
      ) : null}

      <div
        className={cx(
          "grid transition-[grid-template-rows] duration-[220ms] ease-out",
          found ? "mt-3 grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          {found ? (
            <div
              role="status"
              className="flex items-center gap-3 border border-volt/40 bg-volt-tint px-3.5 py-3"
            >
              <Check size={20} strokeWidth={2} className="flex-none text-volt" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] leading-5 text-fog">
                  {found.nickname ? t("checkout.account.found") : t("checkout.account.foundNoName")}
                </div>
                {found.nickname ? (
                  <b className="block truncate text-[16px] font-semibold" data-testid="nickname">
                    <Typewriter key={found.nickname} text={found.nickname} />
                  </b>
                ) : null}
                {found.sandbox ? (
                  <p className="mt-0.5 text-[12px] leading-4 text-fog">
                    {t("checkout.account.sandboxNote")}
                  </p>
                ) : null}
              </div>
              {found.sandbox ? <Tag tone="fog">{t("checkout.account.sandboxTag")}</Tag> : null}
            </div>
          ) : null}
        </div>
      </div>

      {manual ? (
        <div className="mt-4 border border-steel bg-carbon p-3.5">
          <p className="text-[13px] leading-5 text-fog">{t("checkout.account.manualNote")}</p>
          <label className="mt-2.5 flex cursor-pointer items-start gap-2.5 text-[14px] leading-5">
            <input
              type="checkbox"
              checked={manualConfirm}
              onChange={(e) => onManualConfirm(e.target.checked)}
              className="mt-0.5 size-[18px] flex-none accent-volt"
            />
            {t("checkout.account.confirm")}
          </label>
        </div>
      ) : null}
    </div>
  );
}
