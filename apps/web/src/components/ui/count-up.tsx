"use client";

import { useEffect, useRef, useState } from "react";

import type { Locale } from "@/i18n/config";
import { formatInteger } from "@/lib/format";
import { usePrefersReducedMotion } from "@/lib/hooks";

/**
 * CountUp — H9 (angka kepercayaan), A2: hitung naik 0 → nilai saat pertama masuk viewport,
 * 900ms ease-out. HTML server sudah berisi nilai akhir (benar tanpa JS & untuk SEO);
 * animasi baru dimulai ketika elemen terlihat. Reduced motion: tetap nilai akhir.
 * Tiap digit memakai sel lebar tetap (D-013) agar angka tidak "bergetar" saat naik.
 */
export function CountUp({
  value,
  locale,
  durationMs = 900,
}: {
  value: number;
  locale: Locale;
  durationMs?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    let frame = 0;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      const start = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / durationMs);
        const eased = 1 - (1 - p) ** 3;
        setShown(Math.round(value * eased));
        if (p < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, durationMs, reduced]);

  const finalText = formatInteger(value, locale);
  const text = formatInteger(shown, locale);

  return (
    <span ref={ref}>
      <span className="sr-only">{finalText}</span>
      <span aria-hidden="true">
        {[...text].map((char, i) =>
          /\d/.test(char) ? (
            <span key={i} className="digit-cell">
              {char}
            </span>
          ) : (
            <span key={i}>{char}</span>
          ),
        )}
      </span>
    </span>
  );
}
