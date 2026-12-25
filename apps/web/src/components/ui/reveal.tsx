"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * Muncul halus saat digulir ke layar (feedback klien Maple: animasi elegan di toko).
 * Konten TETAP terlihat di HTML server (tanpa JS tidak hilang): hanya bagian yang masih di
 * bawah layar saat halaman dimuat yang disembunyikan sebentar lalu naik-memudar.
 * `stagger` = anak langsung muncul bergantian. Reduced motion → tanpa animasi.
 */
export function Reveal({
  children,
  className,
  stagger = false,
}: {
  children: ReactNode;
  className?: string;
  stagger?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"idle" | "wait" | "in">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Sudah terlihat saat dimuat → biarkan (tanpa kedip).
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    setState("wait");
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setState("in");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-reveal={state}
      className={cx("reveal", stagger && "reveal-stagger", className)}
    >
      {children}
    </div>
  );
}
