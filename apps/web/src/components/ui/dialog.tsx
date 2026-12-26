"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * Dialog — 07 §7, C16. Lebar maks 520, latar carbon, border steel,
 * overlay rgba(0,0,0,.72) TANPA blur. Memakai <dialog> native: fokus terkunci,
 * Esc menutup, fokus kembali ke pemicu secara otomatis.
 */
type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  closeLabel: string;
  children?: ReactNode;
  /** Tombol aksi di kanan bawah. */
  footer?: ReactNode;
  className?: string;
};

export function Dialog({
  open,
  onClose,
  title,
  description,
  closeLabel,
  children,
  footer,
  className,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  // Prop `open` terbaru: event native `close` juga terpicu saat induk sendiri menutup dialog
  // (`el.close()` di efek). Tanpa penjaga ini `onClose` terpanggil ulang dan bisa membatalkan
  // transisi antar-dialog (mis. password → setup 2FA).
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={() => {
        if (openRef.current) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // Klik di overlay (di luar panel) menutup dialog.
        if (event.target === event.currentTarget) onClose();
      }}
      className={cx(
        // HP (≤600px): lembar bawah selebar layar, tinggi maks 100dvh dikurangi sedikit, tombol
        // aksi selalu terlihat di bawah dan diberi jarak area aman (navbar Chrome/gesture bar).
        "rd-dialog fixed inset-0 m-auto h-fit max-h-[calc(100dvh-32px)] w-[min(520px,calc(100vw-32px))] overflow-visible bg-transparent p-0 text-bone",
        "max-[600px]:inset-x-0 max-[600px]:top-auto max-[600px]:bottom-0 max-[600px]:mb-0 max-[600px]:max-h-[calc(100dvh-12px)] max-[600px]:w-full max-[600px]:max-w-none",
        className,
      )}
    >
      <div className="flex max-h-[calc(100dvh-32px)] flex-col border border-steel bg-carbon max-[600px]:max-h-[calc(100dvh-12px)] max-[600px]:border-x-0 max-[600px]:border-b-0">
        <div className="flex shrink-0 items-start gap-4 px-6 pt-5 max-[600px]:px-4">
          <h2 id={titleId} className="t-h2 flex-1">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="-mr-2 grid size-9 place-items-center text-fog transition-colors duration-[140ms] hover:bg-graphite hover:text-bone"
          >
            <X size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
        <div
          className={cx(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-2 pb-6 max-[600px]:px-4",
            !footer && "max-[600px]:pb-[calc(24px+env(safe-area-inset-bottom))]",
          )}
        >
          {description ? (
            <p id={descId} className="text-fog">
              {description}
            </p>
          ) : null}
          {children}
        </div>
        {footer ? (
          <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-steel bg-carbon px-6 py-4 max-[600px]:px-4 max-[600px]:pb-[calc(16px+env(safe-area-inset-bottom))] max-[600px]:[&>*]:flex-1">
            {footer}
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
