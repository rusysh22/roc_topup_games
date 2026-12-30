"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { cx } from "@/lib/cx";

export type PickerOption<V extends string> = {
  value: V;
  label: string;
  /** Isi ringkas di dalam tombol saat opsi ini aktif (ikon / kode). */
  short: ReactNode;
  /** Teks yang TERLIHAT di tombol (mis. "ID") — awal nama aksesibel (WCAG 2.5.3). */
  shortText?: string;
  icon?: ReactNode;
  lang?: string;
};

/**
 * Pemilih ringkas satu tombol (feedback klien Maple): tombol hanya menampilkan pilihan aktif,
 * daftar opsi muncul saat HOVER di desktop (pointer halus) atau saat diklik/ditap & keyboard.
 * Hover hanya mengintip: menu menutup lagi saat kursor pergi. Klik pertama MENGUNCI menu tetap
 * terbuka (bukan menutup menu yang baru muncul karena hover); klik kedua menutup.
 * Pola WAI-ARIA menu button + `menuitemradio`; Esc/klik di luar menutup, fokus kembali ke tombol.
 */
/** Hanya satu pemilih terbuka: yang baru dibuka memberi tahu yang lain untuk menutup. */
const OPEN_EVENT = "rd:picker-open";

export function PickerMenu<V extends string>({
  label,
  value,
  options,
  onChange,
  testId,
}: {
  /** Nama aksesibel grup, mis. "Tema" atau "Bahasa". */
  label: string;
  value: V;
  options: ReadonlyArray<PickerOption<V>>;
  onChange: (value: V) => void;
  testId?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const pinned = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<Array<HTMLButtonElement | null>>([]);
  const hoverTimer = useRef<number | undefined>(undefined);
  const current = options.find((o) => o.value === value) ?? options[0];

  function show(pin: boolean) {
    window.clearTimeout(hoverTimer.current);
    if (pin) pinned.current = true;
    setOpen(true);
  }

  function close() {
    window.clearTimeout(hoverTimer.current);
    pinned.current = false;
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const dismiss = () => {
      window.clearTimeout(hoverTimer.current);
      pinned.current = false;
      setOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) dismiss();
    };
    const onOther = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) dismiss();
    };
    document.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }));
    document.addEventListener("pointerdown", onDown);
    document.addEventListener(OPEN_EVENT, onOther);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener(OPEN_EVENT, onOther);
    };
  }, [open, id]);

  const finePointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function hover(next: boolean) {
    if (!finePointer()) return;
    window.clearTimeout(hoverTimer.current);
    if (pinned.current) return;
    hoverTimer.current = window.setTimeout(() => setOpen(next), next ? 60 : 180);
  }

  function focusItem(index: number) {
    const n = options.length;
    items.current[((index % n) + n) % n]?.focus();
  }

  function onButtonKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      show(true);
      const active = Math.max(
        0,
        options.findIndex((o) => o.value === value),
      );
      window.requestAnimationFrame(() => focusItem(active));
    }
  }

  function onMenuKey(e: KeyboardEvent<HTMLDivElement>) {
    const index = items.current.findIndex((el) => el === document.activeElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusItem(index + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusItem(index - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusItem(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusItem(options.length - 1);
    } else if (e.key === "Escape" || e.key === "Tab") {
      close();
      if (e.key === "Escape") button.current?.focus();
    }
  }

  return (
    <div
      ref={root}
      className="relative"
      onMouseEnter={() => hover(true)}
      onMouseLeave={() => hover(false)}
      data-testid={testId}
    >
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        aria-label={`${current?.shortText ? `${current.shortText} — ` : ""}${label}: ${current?.label ?? ""}`}
        title={open ? undefined : label}
        onClick={() => (pinned.current ? close() : show(true))}
        onKeyDown={onButtonKey}
        className={cx(
          "flex h-9 items-center gap-1.5 border px-2.5 text-[13px] font-semibold transition-colors duration-[140ms]",
          open ? "border-bone bg-graphite text-bone" : "border-steel text-fog hover:text-bone",
        )}
      >
        {current?.short}
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={cx("transition-transform duration-[140ms]", open && "rotate-180")}
        />
      </button>
      {open ? (
        // Jembatan transparan 6px agar hover tidak putus saat kursor turun ke menu.
        <div className="absolute top-full right-0 z-50 pt-1.5">
          <div
            id={`${id}-menu`}
            role="menu"
            aria-label={label}
            onKeyDown={onMenuKey}
            className="min-w-44 border border-steel bg-carbon py-1 shadow-[0_12px_32px_rgb(0_0_0/0.35)] animate-[pop-in_var(--dur-base)_var(--ease-snap)]"
          >
            {options.map((o, i) => {
              const active = o.value === value;
              return (
                <button
                  key={o.value}
                  ref={(el) => {
                    items.current[i] = el;
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  lang={o.lang}
                  tabIndex={-1}
                  onClick={() => {
                    close();
                    button.current?.focus();
                    onChange(o.value);
                  }}
                  className={cx(
                    "flex w-full items-center gap-2.5 px-3 py-2 text-left text-[14px] transition-colors focus-visible:-outline-offset-2",
                    active ? "bg-volt-tint text-volt" : "text-bone hover:bg-graphite",
                  )}
                >
                  {o.icon ? <span className="grid w-5 place-items-center">{o.icon}</span> : null}
                  <span className="flex-1">{o.label}</span>
                  {active ? <Check size={15} aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
