"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { COUNTRY_CODES } from "@/lib/checkout/account";
import { cx } from "@/lib/cx";

import { Flag, regionName } from "./flag";

/**
 * Pemilih kode negara nomor telepon dengan BENDERA (feedback klien Maple). `<select>` bawaan
 * tidak bisa menampilkan gambar, jadi ini listbox ARIA: tombol + daftar, panah/Enter/Esc,
 * ketik huruf untuk lompat. Bisa dikendalikan (`value`/`onChange`) atau dipakai di form biasa
 * lewat `name` (input tersembunyi).
 */
export function CountryCodePicker({
  value,
  defaultValue = "62",
  onChange,
  name,
  label,
  locale,
}: {
  value?: string;
  defaultValue?: string;
  onChange?: (code: string) => void;
  name?: string;
  label: string;
  locale: string;
}) {
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const selected = COUNTRY_CODES.find((c) => c.code === current) ?? COUNTRY_CODES[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function choose(code: string) {
    if (value === undefined) setInner(code);
    onChange?.(code);
    setOpen(false);
    btnRef.current?.focus();
  }

  function openList() {
    setActive(
      Math.max(
        0,
        COUNTRY_CODES.findIndex((c) => c.code === current),
      ),
    );
    setOpen(true);
  }

  function onListKey(e: KeyboardEvent<HTMLUListElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(COUNTRY_CODES.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(COUNTRY_CODES.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(COUNTRY_CODES[active]!.code);
    } else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      setOpen(false);
      if (e.key === "Escape") btnRef.current?.focus();
    } else if (/^[a-z]$/i.test(e.key)) {
      const letter = e.key.toLowerCase();
      const idx = COUNTRY_CODES.findIndex((c) =>
        regionName(c.iso, locale).toLowerCase().startsWith(letter),
      );
      if (idx >= 0) setActive(idx);
    }
  }

  return (
    <div ref={rootRef} className="relative h-full">
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <button
        ref={btnRef}
        type="button"
        data-testid="country-code"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}: ${regionName(selected.iso, locale)} +${selected.code}`}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openList();
          }
        }}
        className="num flex h-full cursor-pointer items-center gap-1.5 pr-2 pl-3 text-[14px] font-medium outline-none focus-visible:bg-steel/40"
      >
        <Flag iso={selected.iso} className="text-[15px]" />
        <span>+{selected.code}</span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={cx("text-fog transition-transform", open && "rotate-180")}
        />
      </button>
      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${listId}-${active}`}
          onKeyDown={onListKey}
          className="absolute top-[calc(100%+6px)] -left-px z-40 max-h-72 w-64 overflow-y-auto border border-steel bg-carbon py-1 shadow-[0_12px_32px_var(--overlay)] outline-none animate-[open-mid_160ms_var(--ease-out)_both]"
        >
          {COUNTRY_CODES.map((c, i) => (
            <li
              key={c.code}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={c.code === current}
              data-code={c.code}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(c.code)}
              className={cx(
                "flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[14px]",
                i === active && "bg-graphite",
                c.code === current && "text-volt",
              )}
            >
              <Flag iso={c.iso} className="text-[16px]" />
              <span className="min-w-0 flex-1 truncate">{regionName(c.iso, locale)}</span>
              <span className="num text-fog">+{c.code}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
