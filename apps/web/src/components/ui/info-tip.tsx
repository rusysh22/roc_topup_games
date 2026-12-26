"use client";

import { Info } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { cx } from "@/lib/cx";

type Pos = { left: number; top: number; arrow: number; below: boolean };

const GAP = 8;
const noop = () => () => {};
const EDGE = 10;

/**
 * Ikon ⓘ dengan tooltip (feedback R9: teks info jangan memenuhi halaman). Muncul saat hover,
 * fokus keyboard, atau tap (HP). Teks tetap terbaca pembaca layar lewat `aria-describedby`.
 *
 * Feedback R11: tooltip dirender di `document.body` dengan posisi `fixed` yang dihitung dari
 * tombol — selalu utuh di dalam layar (dijepit 10px dari tepi), pindah ke bawah bila ruang di atas
 * tidak cukup, dan punya panah yang tetap menunjuk ikonnya.
 */
export function InfoTip({
  children,
  label = "Info",
  className,
  id: idProp,
}: {
  children: ReactNode;
  /** Nama aksesibel tombol. */
  label?: string;
  className?: string;
  /** Id teks tooltip (agar input bisa `aria-describedby` ke sini). */
  id?: string;
}) {
  const autoId = useId();
  const id = idProp ?? `${autoId}-tip`;
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const root = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

  const place = useCallback(() => {
    const b = btn.current?.getBoundingClientRect();
    const tb = tip.current;
    if (!b || !tb) return;
    const w = tb.offsetWidth;
    const h = tb.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const cx = b.left + b.width / 2;
    const left = Math.max(EDGE, Math.min(cx - w / 2, vw - EDGE - w));
    const below = b.top - GAP - h < EDGE;
    const top = below ? b.bottom + GAP : b.top - GAP - h;
    setPos({ left, top, arrow: Math.max(8, Math.min(w - 8, cx - left)), below });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!root.current?.contains(t) && !tip.current?.contains(t)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place]);

  const tooltip = (
    <span
      ref={tip}
      id={id}
      role="tooltip"
      style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}
      className={cx(
        "pointer-events-none fixed z-[90] block w-max max-w-[min(280px,calc(100vw-20px))] border border-info/50 bg-carbon px-3 py-2 text-left text-[12.5px] leading-[19px] font-normal tracking-normal text-bone normal-case shadow-[0_10px_28px_rgb(0_0_0/0.4)] transition-[opacity,translate] duration-[140ms]",
        open && pos ? "visible translate-y-0 opacity-100" : "invisible opacity-0",
        !(open && pos) && (pos?.below ? "-translate-y-1" : "translate-y-1"),
      )}
    >
      {children}
      {/* Panah: kotak kecil diputar 45°, ikut garis tepi info. */}
      <span
        aria-hidden="true"
        style={{ left: (pos?.arrow ?? 0) - 4 }}
        className={cx(
          "absolute size-2 rotate-45 bg-carbon",
          pos?.below
            ? "-top-[5px] border-t border-l border-info/50"
            : "-bottom-[5px] border-r border-b border-info/50",
        )}
      />
    </span>
  );

  return (
    <span
      ref={root}
      className={cx("relative inline-flex shrink-0 align-middle", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-describedby={id}
        aria-expanded={open}
        // Ketuk = buka (fokus sudah membuka lebih dulu, jadi jangan di-toggle); tutup lewat
        // ketuk di luar, Esc, atau blur.
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className={cx(
          "grid size-5 place-items-center transition-colors hover:text-info focus-visible:text-info",
          open ? "text-info" : "text-fog",
        )}
      >
        <Info size={14} strokeWidth={2} aria-hidden="true" />
      </button>
      {/* Sebelum terpasang di klien, teks tetap ada (tersembunyi) untuk aria-describedby. */}
      {mounted ? (
        createPortal(tooltip, document.body)
      ) : (
        <span id={id} role="tooltip" className="sr-only">
          {children}
        </span>
      )}
    </span>
  );
}
