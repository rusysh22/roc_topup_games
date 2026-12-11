"use client";

import { useRef, type KeyboardEvent } from "react";

import { cx } from "@/lib/cx";

/**
 * SegmentedTabs — 07 §7 (mockup `.tabs`): persegi, tinggi 40, item dipisah garis 1px.
 * Aktif = teks bone + latar graphite + garis bawah 2px volt yang "tumbuh" (H8). BUKAN pill.
 * Keyboard: panah kiri/kanan, Home/End (pola WAI-ARIA tabs, aktivasi otomatis).
 */
export type TabItem<V extends string> = { value: V; label: string; disabled?: boolean };

type SegmentedTabsProps<V extends string> = {
  items: ReadonlyArray<TabItem<V>>;
  value: V;
  onValueChange: (value: V) => void;
  label: string;
  /** Prefiks id: tab = `${idBase}-tab-${value}`, panel = `${idBase}-panel`. */
  idBase: string;
  className?: string;
};

export function SegmentedTabs<V extends string>({
  items,
  value,
  onValueChange,
  label,
  idBase,
  className,
}: SegmentedTabsProps<V>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const enabled = items.filter((i) => !i.disabled);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = enabled.findIndex((i) => i.value === value);
    let next = -1;
    if (event.key === "ArrowRight") next = (current + 1) % enabled.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + enabled.length) % enabled.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = enabled.length - 1;
    if (next < 0) return;
    event.preventDefault();
    const target = enabled[next];
    if (!target) return;
    onValueChange(target.value);
    refs.current[items.indexOf(target)]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cx(
        "flex w-max max-w-full overflow-x-auto border border-steel [scrollbar-width:none]",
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
            disabled={item.disabled}
            onClick={() => onValueChange(item.value)}
            className={cx(
              "relative h-10 shrink-0 border-r border-steel px-[18px] text-[14px] font-medium whitespace-nowrap transition-colors duration-[140ms] last:border-r-0",
              "focus-visible:-outline-offset-2",
              active ? "bg-graphite text-bone" : "text-fog hover:text-bone",
              item.disabled && "cursor-not-allowed text-ash hover:text-ash",
            )}
          >
            {item.label}
            {active ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-px h-0.5 bg-volt animate-[tab-grow_var(--dur-base)_var(--ease-snap)]"
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
