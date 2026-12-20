"use client";

import { X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";

/**
 * Toast — 07 §7, G6. Kiri bawah (desktop) / atas (mobile), persegi, garis kiri 3px
 * warna semantik yang "terisi" dari atas ke bawah selama 4 dtk (sisa waktu tampil).
 * Hover/fokus menjeda waktu agar sempat dibaca. Error memakai role="alert".
 */
export type ToastTone = "success" | "error" | "info";
/** Aksi opsional di toast, mis. "Urungkan" (A3). Klik menjalankan aksi lalu menutup toast. */
export type ToastAction = { label: string; onClick: () => void };
export type ToastInput = {
  tone?: ToastTone;
  title: string;
  description?: string;
  action?: ToastAction;
};
type ToastItem = Required<Pick<ToastInput, "tone" | "title">> & {
  id: number;
  description?: string;
  action?: ToastAction;
};

const DURATION_MS = 4000;

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

export function useToast(): (toast: ToastInput) => void {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast harus dipakai di dalam <ToastProvider>");
  return show;
}

const BAR: Record<ToastTone, string> = {
  success: "bg-volt",
  error: "bg-peach",
  info: "bg-fog",
};

function ToastCard({
  toast,
  dismissLabel,
  onDismiss,
}: {
  toast: ToastItem;
  dismissLabel: string;
  onDismiss: (id: number) => void;
}) {
  const [paused, setPaused] = useState(false);
  // Waktu tampil dihitung timer (bukan `animationend`): dengan reduced motion animasi
  // selesai dalam 1ms, padahal toast tetap harus terbaca 4 dtk.
  const remaining = useRef(DURATION_MS);

  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - startedAt;
    };
  }, [paused, onDismiss, toast.id]);

  return (
    <div
      role={toast.tone === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative flex items-start gap-3 border border-steel bg-carbon py-3 pr-2 pl-4 animate-[toast-in_var(--dur-base)_var(--ease-out)]"
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-steel">
        <span
          className={cx(
            "absolute inset-0 origin-top animate-[toast-life_4s_linear_forwards]",
            BAR[toast.tone],
          )}
          style={{ animationPlayState: paused ? "paused" : "running" }}
        />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{toast.title}</p>
        {toast.description ? (
          <p className="text-[13px] leading-5 text-fog">{toast.description}</p>
        ) : null}
      </div>
      {toast.action ? (
        <button
          type="button"
          onClick={() => {
            toast.action?.onClick();
            onDismiss(toast.id);
          }}
          className="h-8 shrink-0 border border-steel px-3 text-[14px] font-medium text-bone transition-colors duration-[140ms] hover:border-bone"
        >
          {toast.action.label}
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label={dismissLabel}
        className="grid size-8 shrink-0 place-items-center text-fog hover:bg-graphite hover:text-bone"
      >
        <X size={16} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = createTranslator(locale);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((item) => item.id !== id));
  }, []);

  const show = useCallback((input: ToastInput) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-2), { tone: "info", ...input, id }]);
  }, []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <section
        aria-label={t("toast.region")}
        className="pointer-events-none fixed inset-x-4 top-4 z-[60] min-[601px]:inset-x-auto min-[601px]:top-auto min-[601px]:bottom-6 min-[601px]:left-6 min-[601px]:w-[380px]"
      >
        <div className="pointer-events-auto flex flex-col gap-2">
          {toasts.map((toast) => (
            <ToastCard
              key={toast.id}
              toast={toast}
              dismissLabel={t("toast.dismiss")}
              onDismiss={dismiss}
            />
          ))}
        </div>
      </section>
    </ToastContext.Provider>
  );
}

export { DURATION_MS as TOAST_DURATION_MS };
