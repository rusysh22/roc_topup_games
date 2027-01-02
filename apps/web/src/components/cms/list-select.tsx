"use client";

import { ChevronDown, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cx } from "@/lib/cx";

/** Kotak "pilih semua" — mencentang semua checkbox `ids` milik form aksi massal. */
export function SelectAll({ formId, label }: { formId: string; label: string }) {
  return (
    <label>
      <input
        type="checkbox"
        aria-label={label}
        className="size-4 accent-[var(--volt)]"
        data-select-all={formId}
        onChange={(e) => {
          const boxes = document.querySelectorAll<HTMLInputElement>(idsSelector(formId));
          boxes.forEach((box) => {
            box.checked = e.currentTarget.checked;
          });
          notifySelection(formId);
        }}
      />
      {/* Hanya tampil saat daftar berbentuk kartu (globals.css). */}
      <span className="cms-select-text">{label}</span>
    </label>
  );
}

const SELECTION_EVENT = "rd:list-selection";

function idsSelector(formId: string): string {
  return `input[name="ids"][form="${formId}"]`;
}

/** Perubahan centang lewat kode tidak memicu `change`; kabari BulkBar secara eksplisit. */
function notifySelection(formId: string) {
  document.dispatchEvent(new CustomEvent(SELECTION_EVENT, { detail: formId }));
}

/**
 * Bilah aksi massal kontekstual (pola Odoo/Gmail): tersembunyi sampai ada baris dicentang,
 * lalu menutupi baris toolbar (absolute, tanpa menggeser tabel) dengan "N dipilih", tombol
 * aksi, dan "Batalkan pilihan". `<form>` selalu ada di DOM agar checkbox `form=` tetap terikat.
 */
export function BulkBar({
  formId,
  label,
  countLabel,
  clearLabel,
  children,
}: {
  formId: string;
  /** Nama aksesibel bilah, mis. "Untuk baris terpilih". */
  label: string;
  /** Mengandung `{n}`, mis. "{n} dipilih". */
  countLabel: string;
  clearLabel: string;
  children: ReactNode;
}) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const recount = () => {
      const boxes = document.querySelectorAll<HTMLInputElement>(idsSelector(formId));
      const checked = Array.from(boxes).filter((b) => b.checked).length;
      setCount(checked);
      const all = document.querySelector<HTMLInputElement>(`input[data-select-all="${formId}"]`);
      if (all) {
        all.checked = checked > 0 && checked === boxes.length;
        all.indeterminate = checked > 0 && checked < boxes.length;
      }
    };
    const onChange = (e: Event) => {
      const el = e.target as HTMLInputElement | null;
      if (el?.name === "ids" && el.getAttribute("form") === formId) recount();
    };
    const onNotify = (e: Event) => {
      if ((e as CustomEvent<string>).detail === formId) recount();
    };
    recount();
    document.addEventListener("change", onChange);
    document.addEventListener(SELECTION_EVENT, onNotify);
    return () => {
      document.removeEventListener("change", onChange);
      document.removeEventListener(SELECTION_EVENT, onNotify);
    };
  }, [formId]);

  const clear = () => {
    document.querySelectorAll<HTMLInputElement>(idsSelector(formId)).forEach((b) => {
      b.checked = false;
    });
    notifySelection(formId);
  };

  return (
    <form
      id={formId}
      hidden={count === 0}
      aria-label={label}
      aria-live="polite"
      className={cx(
        "absolute inset-x-0 top-0 z-20 min-h-full flex-wrap items-center gap-2 border border-volt bg-carbon px-3 py-1.5",
        count === 0 ? "hidden" : "flex",
      )}
    >
      <span className="mr-2 text-[13px] font-semibold text-volt">
        {countLabel.replace("{n}", String(count))}
      </span>
      {children}
      <button
        type="button"
        onClick={clear}
        className="ml-auto flex h-8 items-center gap-1 px-2 text-[13px] text-fog hover:text-bone"
      >
        <X size={14} aria-hidden="true" />
        {clearLabel}
      </button>
    </form>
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
  // Panel tetap terpasang setelah dibuka sekali, supaya tautan yang diklik bisa memberi tahu
  // bahwa datanya sedang dimuat (`NavPending`) walau menunya sudah tertutup.
  const [mounted, setMounted] = useState(false);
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
    <div ref={root} className="relative max-[600px]:static">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setMounted(true);
          setOpen((v) => !v);
        }}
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
          <span className="grid h-5 min-w-5 place-items-center bg-volt px-1 text-[12px] font-bold text-volt-ink">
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
      {mounted ? (
        <div
          id={panelId}
          hidden={!open}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) setOpen(false);
          }}
          className={cx(
            "absolute top-[calc(100%+4px)] z-30 max-h-[min(70dvh,520px)] w-[300px] max-w-[calc(100vw-24px)] overflow-y-auto border border-steel bg-carbon py-1",
            align === "right" ? "right-0" : "left-0",
            "max-[600px]:inset-x-0 max-[600px]:w-auto max-[600px]:max-w-none",
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
