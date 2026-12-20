"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cx } from "@/lib/cx";

/** Kotak "pilih semua" — mencentang semua checkbox `ids` milik form aksi massal. */
export function SelectAll({ formId, label }: { formId: string; label: string }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      className="size-4 accent-[var(--volt)]"
      onChange={(e) => {
        const boxes = document.querySelectorAll<HTMLInputElement>(
          `input[name="ids"][form="${formId}"]`,
        );
        boxes.forEach((box) => {
          box.checked = e.currentTarget.checked;
        });
      }}
    />
  );
}

/** Tombol aksi massal; menolak (dengan toast) bila belum ada baris dipilih. */
export function BulkSubmit({
  formId,
  action,
  danger,
  emptyMessage,
  children,
}: {
  formId: string;
  action: (formData: FormData) => Promise<void>;
  danger?: boolean;
  emptyMessage: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  const toast = useToast();
  return (
    <Button
      type="submit"
      size="sm"
      variant={danger ? "danger" : "secondary"}
      loading={pending}
      formAction={action}
      onClick={(e) => {
        const any = document.querySelector(`input[name="ids"][form="${formId}"]:checked`);
        if (!any) {
          e.preventDefault();
          toast({ tone: "error", title: emptyMessage });
        }
      }}
    >
      {children}
    </Button>
  );
}

/**
 * Menu tarik-turun toolbar ListPage (Filter / Kelompokkan, gaya control panel Odoo, 09 §2.1).
 * Isinya tautan biasa (URL = sumber kebenaran filter); menutup saat tautan diklik,
 * klik di luar, atau Escape.
 */
export function ToolbarMenu({
  label,
  icon,
  count = 0,
  align = "left",
  children,
}: {
  label: string;
  icon: ReactNode;
  /** Jumlah pilihan aktif — ditampilkan di tombol. */
  count?: number;
  align?: "left" | "right";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={cx(
          "flex h-10 items-center gap-2 border px-3 text-[13px] font-semibold transition-colors duration-[140ms]",
          open || count > 0
            ? "border-bone text-bone"
            : "border-steel text-fog hover:border-bone hover:text-bone",
        )}
      >
        {icon}
        {label}
        {count > 0 ? (
          <span className="grid h-5 min-w-5 place-items-center bg-volt px-1 text-[12px] font-bold text-void">
            {count}
          </span>
        ) : null}
        <ChevronDown
          size={14}
          strokeWidth={1.5}
          aria-hidden="true"
          className={cx("transition-transform duration-[140ms]", open && "rotate-180")}
        />
      </button>
      {open ? (
        <div
          id={panelId}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) setOpen(false);
          }}
          className={cx(
            "absolute top-[calc(100%+4px)] z-30 max-h-[min(70dvh,520px)] w-[300px] max-w-[calc(100vw-24px)] overflow-y-auto border border-steel bg-carbon py-1",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
