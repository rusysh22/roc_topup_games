"use client";

import { CornerDownLeft, Search } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";

export type PaletteEntry = { id: string; label: string; group: string; href: Route };

/**
 * Palet perintah dasar — 09 §1 (Cmd/Ctrl+K). Batch 02: lompat ke menu. Pencarian
 * order/invoice/nomor WA ditambahkan bersama modul Pesanan (Batch 05).
 * Pola ARIA combobox + listbox; ↑/↓ memilih, Enter membuka, Esc menutup.
 */
export function CommandPalette({
  locale,
  open,
  onClose,
  entries,
}: {
  locale: Locale;
  open: boolean;
  onClose: () => void;
  entries: readonly PaletteEntry[];
}) {
  const t = createTranslator(locale);
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      inputRef.current?.focus();
    }
    if (!open && el.open) el.close();
  }, [open]);

  const q = query.trim().toLowerCase();
  const results = q
    ? entries.filter((e) => e.label.toLowerCase().includes(q) || e.group.toLowerCase().includes(q))
    : entries;
  const index = Math.min(active, Math.max(0, results.length - 1));

  function close() {
    setQuery("");
    setActive(0);
    onClose();
  }

  function go(entry: PaletteEntry | undefined) {
    if (!entry) return;
    close();
    router.push(entry.href);
  }

  return (
    <dialog
      ref={ref}
      aria-label={t("cms.palette.title")}
      onClose={close}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="rd-dialog fixed inset-x-0 top-[12vh] mx-auto w-[min(560px,calc(100vw-32px))] bg-transparent p-0 text-bone"
    >
      <div className="border border-steel bg-carbon">
        <div className="flex h-12 items-center gap-3 border-b border-steel px-4">
          <Search size={18} strokeWidth={1.5} className="text-fog" aria-hidden="true" />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results[index] ? `${listId}-${results[index].id}` : undefined}
            aria-label={t("cms.palette.placeholder")}
            placeholder={t("cms.palette.placeholder")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((i) => Math.min(i + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(results[index]);
              }
            }}
            className="h-full flex-1 bg-transparent outline-none placeholder:text-ash"
          />
        </div>
        <ul
          id={listId}
          role="listbox"
          aria-label={t("cms.palette.title")}
          className="max-h-[50vh] overflow-y-auto p-1.5"
        >
          {results.length === 0 ? (
            <li className="px-3 py-4 text-[14px] text-fog">{t("cms.palette.empty")}</li>
          ) : (
            results.map((entry, i) => (
              <li
                key={entry.id}
                id={`${listId}-${entry.id}`}
                role="option"
                aria-selected={i === index}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(entry)}
                className={cx(
                  "flex h-11 cursor-pointer items-center gap-3 border-l-2 px-3",
                  i === index ? "border-volt bg-graphite" : "border-transparent",
                )}
              >
                <span className="flex-1 text-[14px] font-medium">{entry.label}</span>
                <span className="text-[12px] text-fog">{entry.group}</span>
                {i === index ? (
                  <CornerDownLeft size={14} className="text-fog" aria-hidden="true" />
                ) : null}
              </li>
            ))
          )}
        </ul>
      </div>
    </dialog>
  );
}
