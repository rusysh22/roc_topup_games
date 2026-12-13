"use client";

import { ChevronDown } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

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
 * Facet dengan banyak opsi (mis. puluhan game) → select native, bukan deretan chip.
 * Nilai = href tujuan; URL tetap sumber kebenaran filter (09 §2.1).
 */
export function FacetSelect({
  label,
  value,
  options,
}: {
  label: string;
  value: string;
  options: { label: string; href: string }[];
}) {
  const router = useRouter();
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => router.push(e.target.value as Route)}
        className="h-8 min-w-[220px] appearance-none rounded-xs border border-steel bg-graphite pr-8 pl-2.5 text-[13px] text-bone outline-none hover:border-bone focus-visible:border-volt"
      >
        {options.map((o) => (
          <option key={o.href} value={o.href}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        strokeWidth={1.5}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-fog"
      />
    </div>
  );
}
