"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";

import { TextField } from "@/components/ui/text-field";
import { createTranslator, type MessageKey } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/auth/schemas";
import type { AuthFormState } from "@/server/auth-actions";

/**
 * Potongan UI form auth. Error = blok peach dengan garis kiri (pola CMS), notice = volt.
 * Teks dari kamus `auth.*`; kunci error dari server diterjemahkan di sini (tanpa kode mentah).
 */

export function useAuthT(locale: Locale) {
  const t = createTranslator(locale);
  /** Terjemahkan kunci dari state aksi (string) + placeholder bawaan min/max. */
  const tk = (key: string | undefined, vars?: Record<string, string | number>) =>
    key ? t(key as MessageKey, { min: PASSWORD_MIN, max: PASSWORD_MAX, ...vars }) : undefined;
  return { t, tk };
}

export function FormAlert({ state, locale }: { state: AuthFormState; locale: Locale }) {
  const { tk } = useAuthT(locale);
  if (state.error) {
    return (
      <p
        role="alert"
        className="border-l-2 border-peach bg-peach-tint px-3 py-2 text-[14px] text-peach"
      >
        {tk(state.error, state.errorVars)}
      </p>
    );
  }
  if (state.notice) {
    return (
      <p role="status" className="border-l-2 border-volt bg-volt-tint px-3 py-2 text-[14px]">
        {tk(state.notice)}
      </p>
    );
  }
  return null;
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="border-l-2 border-volt bg-volt-tint px-3 py-2 text-[14px]">
      {children}
    </p>
  );
}

type PasswordFieldProps = Omit<ComponentProps<typeof TextField>, "type" | "suffix"> & {
  locale: Locale;
};

/** TextField password + tombol tampilkan/sembunyikan (44×48, ikon garis). */
export function PasswordField({ locale, ...props }: PasswordFieldProps) {
  const { t } = useAuthT(locale);
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      suffix={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("auth.fields.hidePassword") : t("auth.fields.showPassword")}
          aria-pressed={visible}
          className="grid h-full w-11 place-items-center text-fog hover:text-bone focus-visible:-outline-offset-2"
        >
          {visible ? (
            <EyeOff size={18} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Eye size={18} strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>
      }
    />
  );
}

/** Input OTP 6 digit (satu field, numeric, autocomplete one-time-code). */
export function OtpField({
  locale,
  label,
  error,
  name = "otp",
  hint,
}: {
  locale: Locale;
  label?: string;
  error?: string;
  name?: string;
  /** `null` = tanpa hint (mis. kode aplikasi autentikator). */
  hint?: string | null;
}) {
  const { t } = useAuthT(locale);
  return (
    <TextField
      label={label ?? t("auth.fields.otp")}
      name={name}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      maxLength={6}
      required
      hint={hint === null ? undefined : (hint ?? t("auth.fields.otpHint"))}
      error={error}
      className="font-mono text-[20px] tracking-[0.4em]"
    />
  );
}
