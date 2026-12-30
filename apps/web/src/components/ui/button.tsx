import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * Button — 07 §3.2 & §7, animasi G3/G4/C12/C17.
 *  primary   : gradasi ungu merek (globals.css, D-061) + chamfer 6px, teks volt-ink (Beli, Bayar, Simpan)
 *  secondary : border steel → bone saat hover
 *  danger    : border & teks peach (Hapus, Refund). `danger-solid` hanya di dialog konfirmasi
 *  ghost     : teks fog, tanpa border (aksi tersier)
 * State: hover, fokus (outline global), tekan (scale .98), nonaktif, loading (3 segmen, C17).
 */
export type ButtonVariant = "primary" | "secondary" | "danger" | "danger-solid" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "chamfer-btn bg-volt text-volt-ink disabled:bg-graphite disabled:text-ash aria-disabled:bg-graphite aria-disabled:text-ash",
  secondary:
    "border border-steel text-bone hover:border-bone disabled:text-ash disabled:hover:border-steel",
  danger:
    "border border-danger text-danger hover:bg-danger-tint disabled:border-steel disabled:text-ash",
  "danger-solid":
    "chamfer-btn bg-peach text-void hover:bg-peach-press disabled:bg-graphite disabled:text-ash",
  ghost: "text-fog hover:bg-graphite hover:text-bone disabled:text-ash",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-[14px]",
  md: "h-11 px-5 text-[15px]",
  lg: "h-[52px] px-6 text-[16px]",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  block = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  className?: string;
}): string {
  return cx(
    "inline-flex select-none items-center justify-center gap-2 font-semibold whitespace-nowrap",
    "transition-[background-color,color,border-color,transform] duration-[140ms] ease-out",
    "active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100",
    VARIANT[variant],
    SIZE[size],
    block && "w-full",
    className,
  );
}

/** C17 — tiga segmen garis yang terisi bergiliran (bukan spinner bulat). */
function LoadingSegments() {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[0, 300, 600].map((delay) => (
        <span
          key={delay}
          className="h-[3px] w-3 bg-current animate-[seg-load_900ms_linear_infinite]"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  /** Menampilkan C17 dan menonaktifkan tombol. `loadingLabel` dibaca pembaca layar. */
  loading?: boolean;
  loadingLabel?: string;
  /** C12 — sapuan cahaya sekali saat tombol baru menjadi siap. */
  ready?: boolean;
  icon?: ReactNode;
};

export function Button({
  variant,
  size,
  block,
  loading = false,
  loadingLabel,
  ready = false,
  icon,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({
        variant,
        size,
        block,
        className: cx(ready && !disabled && "btn-ready", className),
      })}
      {...rest}
    >
      {loading ? (
        <>
          <LoadingSegments />
          {loadingLabel ? <span className="sr-only">{loadingLabel}</span> : null}
        </>
      ) : (
        <>
          {icon}
          {children}
        </>
      )}
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  icon?: ReactNode;
};

/** Tautan bergaya tombol (navigasi), mis. CTA banner "Top up sekarang". */
export function ButtonLink({
  variant,
  size,
  block,
  icon,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, block, className })} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
