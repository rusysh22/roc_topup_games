"use client";

import { useRef, type KeyboardEvent } from "react";

import { cx } from "@/lib/cx";

/**
 * Sub-tab bergaris bawah — mockup `.subtabs` (grup nominal & tab info produk, CHK-06/22).
 * Tinggi 40, aktif = teks bone + garis 2px volt yang tumbuh (H8). Scroll horizontal di mobile.
 * Keyboard: panah kiri/kanan, Home/End (pola WAI-ARIA tabs, aktivasi otomatis).
 */
export function SubTabs<V extends string>({
  items,
  value,
  onValueChange,
  label,
  idBase,
  className,
}: {
  items: ReadonlyArray<{ value: V; label: string }>;
  value: V;
  onValueChange: (value: V) => void;
  label: string;
  /** Tab = `${idBase}-tab-${value}`, panel = `${idBase}-panel`. */
  idBase: string;
  className?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = items.findIndex((i) => i.value === value);
    let next = -1;
    if (event.key === "ArrowRight") next = (current + 1) % items.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    const target = items[next];
    if (!target) return;
    event.preventDefault();
    onValueChange(target.value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cx(
        "tab-scroll-fade flex overflow-x-auto border-b border-steel [scrollbar-width:none]",
        className,
      )}
    >
      {items.map((item, index) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            id={`${idBase}-tab-${item.value}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${idBase}-panel`}
            tabIndex={active ? 0 : -1}
            onClick={() => onValueChange(item.value)}
            className={cx(
              "relative h-10 shrink-0 px-4 text-[14px] font-medium whitespace-nowrap transition-colors duration-[140ms] focus-visible:-outline-offset-2",
              active ? "text-bone" : "text-fog hover:text-bone",
            )}
          >
            {item.label}
            {active ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-volt animate-[tab-grow_var(--dur-base)_var(--ease-out)]"
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
