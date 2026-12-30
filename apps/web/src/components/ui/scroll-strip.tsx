"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cx } from "@/lib/cx";
import { usePrefersReducedMotion } from "@/lib/hooks";

/**
 * Baris pilihan yang bisa digeser: satu baris, tepi memudar selama masih ada isi di arah itu,
 * panah untuk pengguna mouse. Anak dengan `aria-current` digeser ke dalam tampilan saat dibuka.
 */
export function ScrollStrip({
  children,
  prevLabel,
  nextLabel,
}: {
  /** Baris `<li>`. */
  children: ReactNode;
  prevLabel: string;
  nextLabel: string;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const reduced = usePrefersReducedMotion();
  const [more, setMore] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const left = el.scrollLeft > 2;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
    };
    const current = el.querySelector<HTMLElement>("[aria-current]");
    // Hanya menggeser baris ini, halaman tidak ikut bergerak.
    if (current) {
      const box = el.getBoundingClientRect();
      const item = current.getBoundingClientRect();
      if (item.right > box.right || item.left < box.left)
        el.scrollLeft += item.left - box.left - (box.width - item.width) / 2;
    }
    read();
    el.addEventListener("scroll", read, { passive: true });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", read);
      ro.disconnect();
    };
  }, []);

  const move = (dir: 1 | -1) => {
    const el = ref.current;
    el?.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: reduced ? "auto" : "smooth" });
  };
  const arrow = (dir: 1 | -1, label: string) => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      onClick={() => move(dir)}
      className={cx(
        "absolute top-1/2 z-10 hidden size-8 -translate-y-1/2 place-items-center border border-steel bg-carbon text-bone transition-colors duration-[140ms] hover:border-volt [@media(hover:hover)]:grid",
        dir === 1 ? "right-0" : "left-0",
      )}
    >
      {dir === 1 ? (
        <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  );

  return (
    <div className="relative">
      {more.left ? arrow(-1, prevLabel) : null}
      <ul
        ref={ref}
        data-more-left={more.left || undefined}
        data-more-right={more.right || undefined}
        className="scroll-strip flex gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
      >
        {children}
      </ul>
      {more.right ? arrow(1, nextLabel) : null}
    </div>
  );
}
