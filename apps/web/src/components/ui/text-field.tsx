"use client";

import { useId, type ComponentProps, type ReactNode } from "react";

import { cx } from "@/lib/cx";

import { InfoTip } from "./info-tip";

/**
 * TextField — 07 §7: tinggi 48, latar graphite, border steel, label DI ATAS (bukan floating),
 * hint di bawah. Fokus: border bone. Error: border & hint peach + goyang (C5).
 * `checking` menampilkan scanline hijau di bawah field (C3, cek ID).
 */
type TextFieldProps = Omit<ComponentProps<"input">, "size"> & {
  label: string;
  hint?: ReactNode;
  /**
   * "tip" (default, feedback R9) = petunjuk di ikon ⓘ samping label; "inline" = teks di bawah.
   * Pesan error selalu tampil di bawah.
   */
  hintMode?: "tip" | "inline";
  error?: ReactNode;
  /** Tandai salah tanpa pesan di field ini (mis. cek ID gagal, pesannya di luar field). */
  invalid?: boolean;
  checking?: boolean;
  /** Elemen di kanan dalam field, mis. tombol bantuan (?) atau satuan. */
  suffix?: ReactNode;
  /** Elemen di kiri dalam field, mis. pemilih kode negara. */
  leading?: ReactNode;
  containerClassName?: string;
};

export function TextField({
  label,
  hint,
  hintMode = "tip",
  error,
  invalid: invalidProp = false,
  checking = false,
  suffix,
  leading,
  required,
  disabled,
  id,
  containerClassName,
  className,
  ...inputProps
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const tip = !error && hint && hintMode === "tip";
  const message = error ?? (tip ? null : hint);
  const invalid = Boolean(error) || invalidProp;

  return (
    <div className={containerClassName}>
      <label htmlFor={inputId} className="mb-1.5 block text-[13px] leading-5 font-medium">
        {label}
        {required ? (
          <span className="text-peach" aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
        {tip ? (
          <InfoTip id={hintId} className="ml-1 -my-1">
            {hint}
          </InfoTip>
        ) : null}
      </label>
      <div
        className={cx(
          "relative flex h-12 items-center rounded-xs border bg-graphite transition-colors duration-[140ms]",
          invalid
            ? "border-peach animate-[shake-x_300ms_ease-out]"
            : "border-steel focus-within:border-bone",
          disabled && "opacity-60",
        )}
      >
        {leading ? (
          <div className="flex h-full items-center border-r border-steel">{leading}</div>
        ) : null}
        <input
          id={inputId}
          required={required}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={message || tip ? hintId : undefined}
          className={cx(
            "h-full min-w-0 flex-1 bg-transparent px-3.5 outline-none placeholder:text-ash disabled:cursor-not-allowed",
            className,
          )}
          {...inputProps}
        />
        {suffix ? (
          <div className="flex h-full items-center border-l border-steel">{suffix}</div>
        ) : null}
        {checking ? (
          <span className="absolute inset-x-0 -bottom-px h-0.5 overflow-hidden" aria-hidden="true">
            <span className="absolute inset-y-0 w-[30%] bg-volt animate-[scanline_900ms_linear_infinite]" />
          </span>
        ) : null}
      </div>
      {message ? (
        <p
          id={hintId}
          className={cx("mt-1.5 text-[13px] leading-5", error ? "text-peach" : "text-fog")}
          role={error ? "alert" : undefined}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
