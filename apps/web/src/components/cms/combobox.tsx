"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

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
  const q = query.trim().toLowerCase();
  const results = q
    ? options.filter((o) => o.label.toLowerCase().includes(q) || o.hint?.toLowerCase().includes(q))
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
  useEffect(() => {
    const form = hiddenRef.current?.form;
    if (!form) return;
    const onReset = () => {
      setInner(defaultValue);
      onValueChange?.(defaultValue);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [defaultValue, onValueChange]);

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
      <input ref={hiddenRef} type="hidden" name={name} value={value} />
      <div
        className={cx(
          "flex h-11 items-center rounded-xs border bg-graphite transition-colors duration-[140ms]",
          invalid ? "border-peach" : "border-steel focus-within:border-bone",
          disabled && "opacity-60",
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
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-[14px] outline-none placeholder:text-ash disabled:cursor-not-allowed"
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
          className="mr-3 shrink-0 text-fog"
          aria-hidden="true"
        />
      </div>
      {open && !disabled ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto border border-steel bg-carbon p-1"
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
