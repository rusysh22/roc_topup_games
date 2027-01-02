"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { useFormReset } from "@/lib/hooks";
import { cx } from "@/lib/cx";

export type ComboOption = { value: string; label: string; hint?: string };

/**
 * Combobox — 09 §2.5 (tidak ada `<select>` mentah). Satu pilihan dengan pencarian.
 * Pola ARIA 1.2 combobox + listbox; nilai dikirim lewat input tersembunyi `name`.
 * Ikut reset form (Buang) dan atribut `disabled` dari fieldset induk.
 */
export function Combobox({
  id,
  name,
  options,
  defaultValue = "",
  value: controlled,
  onValueChange,
  placeholder,
  emptyText,
  clearLabel,
  allowEmpty = false,
  disabled = false,
  invalid = false,
  describedBy,
  required,
  ariaLabel,
  compact = false,
}: {
  id: string;
  name: string;
  options: readonly ComboOption[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder: string;
  emptyText: string;
  clearLabel: string;
  allowEmpty?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  required?: boolean;
  /** Untuk combobox tanpa <label> (mis. sel line table). */
  ariaLabel?: string;
  /** Tinggi 40px & teks 13px — untuk baris form padat (mis. pemetaan SKU-supplier). */
  compact?: boolean;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const selected = options.find((o) => o.value === value);
  // Cari per kata (urutan bebas): "arena 172" cocok dengan "AL-DM-172 · Arena Legends — 172 Diamond".
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = tokens.length
    ? options.filter((o) => {
        const hay = `${o.label} ${o.hint ?? ""}`.toLowerCase();
        return tokens.every((tk) => hay.includes(tk));
      })
    : options;

  function choose(next: string) {
    setInner(next);
    onValueChange?.(next);
    setOpen(false);
    setQuery("");
    // Beri tahu form bahwa ada perubahan (peringatan belum disimpan).
    hiddenRef.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // Reset form → kembali ke nilai awal.
  useFormReset(hiddenRef, () => {
    setInner(defaultValue);
    onValueChange?.(defaultValue);
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const activeOption = results[Math.min(active, results.length - 1)];

  return (
    <div ref={rootRef} className="relative">
      {required ? (
        // Wajib: input teks tersembunyi (bukan type=hidden) supaya validasi bawaan browser
        // menahan submit saat kosong; fokus dialihkan ke kolom pencarian.
        <input
          ref={hiddenRef}
          name={name}
          value={value}
          required
          onChange={() => {}}
          tabIndex={-1}
          aria-hidden="true"
          onInvalid={() => document.getElementById(id)?.focus()}
          className="pointer-events-none absolute bottom-0 left-3 h-px w-px opacity-0"
        />
      ) : (
        <input ref={hiddenRef} type="hidden" name={name} value={value} />
      )}
      <div
        className={cx(
          cx(
            "flex items-center rounded-xs border transition-colors duration-[140ms]",
            !disabled && "bg-graphite",
          ),
          compact ? "h-10" : "h-11",
          // Mode baca: tampil sebagai teks biasa, sama dengan isian lain.
          disabled
            ? "border-transparent bg-transparent"
            : invalid
              ? "border-peach"
              : "border-steel focus-within:border-bone",
        )}
      >
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && activeOption ? `${listId}-${activeOption.value}` : undefined
          }
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-required={required || undefined}
          aria-label={ariaLabel}
          title={open ? undefined : selected?.label}
          disabled={disabled}
          autoComplete="off"
          placeholder={selected ? selected.label : placeholder}
          value={open ? query : (selected?.label ?? "")}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((i) => Math.min(i + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter") {
              if (open && activeOption) {
                e.preventDefault();
                choose(activeOption.value);
              }
            } else if (e.key === "Escape") {
              setOpen(false);
              setQuery("");
            } else if (e.key === "Tab") {
              setOpen(false);
              setQuery("");
            }
          }}
          className={cx(
            "h-full min-w-0 flex-1 truncate bg-transparent px-3 text-bone outline-none placeholder:text-ash disabled:cursor-default disabled:px-0",
            compact ? "text-[13px]" : "text-[14px]",
          )}
        />
        {allowEmpty && value && !disabled ? (
          <button
            type="button"
            aria-label={clearLabel}
            onClick={() => choose("")}
            className="grid size-9 place-items-center text-fog hover:text-bone"
          >
            <X size={14} aria-hidden="true" />
          </button>
        ) : null}
        <ChevronDown
          size={16}
          strokeWidth={1.5}
          className={cx("mr-3 shrink-0 text-fog", disabled && "hidden")}
          aria-hidden="true"
        />
      </div>
      {open && !disabled ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute top-full left-0 z-30 mt-1 max-h-72 w-full overflow-y-auto border border-steel bg-carbon p-1"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2.5 text-[13px] text-fog">{emptyText}</li>
          ) : (
            results.map((o, i) => (
              <li
                key={o.value}
                id={`${listId}-${o.value}`}
                role="option"
                aria-selected={o.value === value}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(o.value)}
                className={cx(
                  "flex min-h-10 cursor-pointer items-center gap-2 px-3 py-1.5 text-[14px]",
                  activeOption?.value === o.value && "bg-graphite",
                )}
              >
                <span className="flex-1">
                  {o.label}
                  {o.hint ? <span className="block text-[12px] text-fog">{o.hint}</span> : null}
                </span>
                {o.value === value ? (
                  <Check size={14} className="text-volt" aria-hidden="true" />
                ) : null}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
