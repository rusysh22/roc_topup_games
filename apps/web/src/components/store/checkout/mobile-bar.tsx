"use client";

import { ChevronUp, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { RollingNumber } from "@/components/ui/rolling-number";
import { formatMoney } from "@/lib/format";
import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";

/**
 * Bar checkout mobile (≤960px) — mockup `.mbar`, 02 §6.3: total + tombol Beli, naik dari bawah
 * saat nominal pertama dipilih (C14, 260ms). Ketuk/tarik ke atas → sheet ringkasan (C15):
 * mengikuti jari, lepas → snap buka/tutup dengan pegas ringan. Reduced motion: tanpa drag,
 * ketuk buka/tutup saja. Sheet = <dialog> native (fokus terkunci, Esc menutup).
 */

const CLOSE_DISTANCE = 96;
const OPEN_DISTANCE = 40;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function MobileBar({
  open,
  onOpenChange: setOpen,
  total,
  originalTotal = null,
  ready,
  locale,
  onBuy,
  children,
}: {
  /** Sheet ringkasan; induk juga membukanya sendiri saat semua langkah lengkap. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: bigint;
  /** Total sebelum potongan (R12): tampil kecil dicoret di samping total. */
  originalTotal?: bigint | null;
  ready: boolean;
  locale: Locale;
  onBuy: () => void;
  /** Isi sheet (ringkasan lengkap); `close` menutup sheet, mis. sebelum dialog konfirmasi. */
  children: (close: () => void) => ReactNode;
}) {
  const t = createTranslator(locale);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const barStart = useRef<number | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  // Sheet tertutup otomatis bila layar melebar ke desktop (ringkasan sticky mengambil alih).
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 961px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [setOpen]);

  function onSheetDown(e: PointerEvent<HTMLDivElement>) {
    if (reducedMotion()) return;
    start.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onSheetMove(e: PointerEvent<HTMLDivElement>) {
    if (start.current === null) return;
    setDrag(Math.max(0, e.clientY - start.current));
  }
  function onSheetUp() {
    if (start.current === null) return;
    start.current = null;
    if (drag > CLOSE_DISTANCE) setOpen(false);
    setDrag(0);
  }

  function onBarDown(e: PointerEvent<HTMLButtonElement>) {
    barStart.current = e.clientY;
  }
  function onBarMove(e: PointerEvent<HTMLButtonElement>) {
    if (barStart.current === null || reducedMotion()) return;
    if (barStart.current - e.clientY > OPEN_DISTANCE) {
      barStart.current = null;
      setOpen(true);
    }
  }

  return (
    <>
      <div
        className="hide-on-keyboard fixed inset-x-0 bottom-0 z-40 hidden h-[calc(72px+env(safe-area-inset-bottom))] items-center gap-3 border-t border-steel bg-graphite px-4 pb-[env(safe-area-inset-bottom)] animate-[bar-up_260ms_var(--ease-out)] max-[960px]:flex"
        data-testid="mobile-bar"
      >
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          onPointerDown={onBarDown}
          onPointerMove={onBarMove}
          onPointerUp={() => (barStart.current = null)}
          className="flex min-w-0 flex-1 touch-none items-center gap-2 text-left"
        >
          <span className="min-w-0">
            <span className="flex items-center gap-1 text-[13px] leading-5 text-fog">
              {t("checkout.summary.open")}
              <ChevronUp size={14} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <span className="flex flex-wrap items-baseline gap-x-2">
              <b
                className={cx(
                  "block text-[20px] leading-7 font-bold",
                  originalTotal !== null && originalTotal > total && "text-success",
                )}
              >
                <RollingNumber value={total} locale={locale} format="money" />
              </b>
              {originalTotal !== null && originalTotal > total ? (
                <s className="num text-[12px] leading-4 text-fog decoration-peach/80">
                  <span className="sr-only">{t("checkout.summary.originalPrice")} </span>
                  {formatMoney(originalTotal, locale)}
                </s>
              ) : null}
            </span>
          </span>
        </button>
        <span className={cx("flex-none", ready && "buy-cue")}>
          <Button
            ready={ready}
            aria-disabled={!ready || undefined}
            onClick={onBuy}
            data-testid="mobile-buy"
          >
            {t("checkout.summary.buy")}
          </Button>
        </span>
      </div>

      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
        className="rd-dialog fixed inset-x-0 top-auto bottom-0 m-0 h-auto max-h-[85dvh] w-full max-w-none overflow-visible bg-transparent p-0 text-bone"
      >
        <div
          className={cx(
            "flex max-h-[85dvh] flex-col border-t border-steel bg-carbon",
            drag === 0 && "transition-transform duration-[260ms] ease-[var(--ease-snap)]",
          )}
          style={{ transform: drag ? `translateY(${drag}px)` : undefined }}
        >
          <div
            onPointerDown={onSheetDown}
            onPointerMove={onSheetMove}
            onPointerUp={onSheetUp}
            onPointerCancel={onSheetUp}
            className="flex touch-none items-center justify-between px-4 pt-2 pb-1"
          >
            <span aria-hidden="true" className="mx-auto h-1 w-10 bg-steel" />
          </div>
          <div className="flex items-center justify-between px-4">
            <span id={titleId} className="sr-only">
              {t("checkout.summary.sheetLabel")}
            </span>
            <span />
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("common.close")}
              className="-mr-2 grid size-9 place-items-center text-fog hover:text-bone"
            >
              <X size={20} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
          {/* Isi hanya dirender saat terbuka: tidak ada ringkasan ganda di DOM. */}
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(24px+env(safe-area-inset-bottom))]">
            {open ? children(() => setOpen(false)) : null}
          </div>
        </div>
      </dialog>
    </>
  );
}
