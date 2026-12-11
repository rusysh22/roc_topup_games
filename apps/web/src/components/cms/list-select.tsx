"use client";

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
        const boxes = document.querySelectorAll<HTMLInputElement>(`input[name="ids"][form="${formId}"]`);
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
