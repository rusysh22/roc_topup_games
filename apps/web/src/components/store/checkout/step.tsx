"use client";

import { ArrowRight, Check } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cx } from "@/lib/cx";

/**
 * Satu langkah checkout — mockup `.step`. Saat lengkap garis kiri volt mengisi dari atas ke
 * bawah (C2, 220ms ease-snap); nomor 28px jadi kotak volt; ikon centang + "Lengkap" muncul scale 0.6→1.
 * `aside` = teks kanan pengganti tanda lengkap (mis. "Opsional" pada promo).
 */
export function Step({
  id,
  n,
  title,
  done,
  doneLabel,
  aside,
  highlight = false,
  current = false,
  currentLabel,
  notice,
  children,
}: {
  id: string;
  n: number;
  title: string;
  done: boolean;
  doneLabel: string;
  aside?: ReactNode;
  /** Kedip sekali saat dituju dari daftar "Lengkapi dulu" (C13). */
  highlight?: boolean;
  /** Langkah berikutnya yang harus dilengkapi: latar solid + garis & nomor volt (feedback Maple). */
  current?: boolean;
  /** Label kecil "Langkah berikutnya" di sisi kanan judul saat `current`. */
  currentLabel?: string;
  /** Tanda berhasil + hitung mundur sebelum gulir ke langkah berikutnya (R8). */
  notice?: ReactNode;
  children: ReactNode;
}) {
  const headingId = `${id}-title`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      aria-current={current ? "step" : undefined}
      data-current={current || undefined}
      className={cx(
        "relative scroll-mt-28 border-l-2 pt-1 pb-7 pl-6 transition-colors duration-[220ms] max-[600px]:pl-4",
        current
          ? "-mx-px mb-3 border-volt bg-volt-tint pt-4 pr-5 max-[600px]:pr-3"
          : "border-steel",
      )}
    >
      {/* C2 — garis volt mengisi dari atas ke bawah di atas garis steel. */}
      <span
        aria-hidden="true"
        className={cx(
          "absolute top-0 -left-0.5 h-full w-0.5 origin-top bg-volt transition-transform duration-[220ms] ease-[var(--ease-snap)]",
          done ? "scale-y-100" : "scale-y-0",
        )}
      />
      <div className="mb-4 flex items-center gap-3">
        <span
          aria-hidden="true"
          className={cx(
            "grid size-7 flex-none place-items-center border text-[14px] font-bold transition-colors duration-[220ms]",
            done || current ? "border-volt bg-volt text-volt-ink" : "border-steel bg-graphite",
          )}
        >
          {n}
        </span>
        <h2
          id={headingId}
          className={cx(
            "text-[20px] leading-7 font-semibold tracking-[-0.01em]",
            highlight && "animate-[blink_220ms_2]",
          )}
        >
          {title}
        </h2>
        {current && !done && currentLabel ? (
          <span className="ml-auto bg-volt px-2 py-0.5 text-[12px] leading-5 font-semibold text-volt-ink">
            {currentLabel}
          </span>
        ) : aside ? (
          <span className="ml-auto text-[13px] leading-5 text-fog">{aside}</span>
        ) : done ? (
          // Feedback R9: cukup centang hijau, teks "Selesai" hanya untuk pembaca layar.
          <span
            data-testid="step-done"
            className="ml-auto grid size-7 place-items-center bg-success text-void animate-[pop-in_var(--dur-base)_var(--ease-snap)]"
            title={doneLabel}
          >
            <Check size={17} strokeWidth={3} aria-hidden="true" />
            <span className="sr-only">{doneLabel}</span>
          </span>
        ) : null}
      </div>
      {children}
      {notice}
    </section>
  );
}

const noop = () => () => {};

export type AdvanceState = {
  from: string;
  title: string;
  /** Nilai yang dipilih (nickname, nominal, metode, kode) — ditonjolkan. */
  detail: string | null;
  ms: number;
  key: number;
};

/**
 * Notifikasi pilihan berhasil (feedback R9): pop-up di atas layar yang meluncur turun, berisi
 * ikon langkah + centang, judul singkat, nilai yang dipilih, dan bilah hitung mundur ke langkah
 * berikutnya (R11: tanpa baris "Berikutnya", jeda 1,5 detik). "Lanjut" = gulir sekarang; "Ubah" = tetap di langkah ini.
 */
export function AdvanceToast({
  state,
  icon,
  nextLabel,
  stayLabel,
  onNext,
  onStay,
}: {
  state: AdvanceState;
  icon: ReactNode;
  nextLabel: string;
  stayLabel: string;
  onNext: () => void;
  onStay: () => void;
}) {
  // Portal hanya di klien (document.body tidak ada saat SSR).
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex justify-center px-3 max-[600px]:top-2">
      <div
        key={state.key}
        role="status"
        aria-live="polite"
        data-testid="advance-notice"
        className="advance-toast pointer-events-auto relative w-full max-w-[520px] overflow-hidden border border-success/50 bg-carbon shadow-[0_18px_48px_rgb(0_0_0/0.45)]"
      >
        <div className="flex min-h-[64px] items-center gap-3 px-3 py-2.5">
          <span className="relative shrink-0">
            {icon}
            <span
              aria-hidden="true"
              className="absolute -right-1.5 -bottom-1.5 grid size-5 place-items-center bg-success text-void ring-2 ring-carbon animate-[pop-in_var(--dur-base)_var(--ease-snap)_120ms_both]"
            >
              <Check size={13} strokeWidth={3.5} />
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] leading-4 font-semibold tracking-[0.04em] text-success uppercase">
              {state.title}
            </p>
            {state.detail ? (
              <p className="truncate text-[16px] leading-6 font-bold">{state.detail}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onStay}
              className="h-9 border border-steel px-3 text-[13px] font-medium text-fog transition-colors hover:border-bone hover:text-bone"
            >
              {stayLabel}
            </button>
            <button
              type="button"
              onClick={onNext}
              className="chamfer-btn inline-flex h-9 items-center gap-1 bg-success px-3.5 text-[13px] font-semibold text-void transition-opacity hover:opacity-90"
            >
              {nextLabel}
              <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        </div>
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[3px] w-full origin-left bg-success"
          style={{ animation: `advance-bar ${state.ms}ms linear forwards` }}
        />
      </div>
    </div>,
    document.body,
  );
}
