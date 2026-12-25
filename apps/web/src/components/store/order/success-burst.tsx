"use client";

import type { CSSProperties } from "react";
import { useEffect, useState, useSyncExternalStore } from "react";

// 16 partikel persegi (08_ANIMATION_SPEC P7: <=24 partikel, 700ms sekali, sudut tajam).
const PARTICLES = [
  { x: "-58px", y: "-46px", delay: "0ms", color: "bg-success" },
  { x: "56px", y: "-48px", delay: "30ms", color: "bg-gold" },
  { x: "-72px", y: "10px", delay: "20ms", color: "bg-gold" },
  { x: "70px", y: "12px", delay: "40ms", color: "bg-success" },
  { x: "-42px", y: "48px", delay: "50ms", color: "bg-success" },
  { x: "44px", y: "50px", delay: "20ms", color: "bg-gold" },
  { x: "-18px", y: "-62px", delay: "40ms", color: "bg-gold" },
  { x: "18px", y: "-60px", delay: "10ms", color: "bg-success" },
  { x: "-64px", y: "-22px", delay: "60ms", color: "bg-success" },
  { x: "66px", y: "-18px", delay: "55ms", color: "bg-gold" },
  { x: "-26px", y: "56px", delay: "35ms", color: "bg-gold" },
  { x: "28px", y: "58px", delay: "65ms", color: "bg-success" },
  { x: "0px", y: "-70px", delay: "25ms", color: "bg-success" },
  { x: "0px", y: "66px", delay: "45ms", color: "bg-gold" },
  { x: "-48px", y: "28px", delay: "15ms", color: "bg-success" },
  { x: "50px", y: "30px", delay: "50ms", color: "bg-gold" },
] as const;

function subscribeReducedMotion(cb: () => void) {
  const mql = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  mql?.addEventListener("change", cb);
  return () => mql?.removeEventListener("change", cb);
}

function getReducedMotion() {
  return typeof window !== "undefined"
    ? Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    : false;
}

export function SuccessBurst() {
  const reduced = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => true);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(() => setDone(true), 760);
    return () => window.clearTimeout(id);
  }, [reduced]);

  if (reduced || done) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="success-burst"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          style={
            {
              "--x": p.x,
              "--y": p.y,
              animationDelay: p.delay,
            } as CSSProperties
          }
          className={`absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 animate-[particle_700ms_var(--ease-out)_both] ${p.color}`}
        />
      ))}
    </div>
  );
}

export function CountUpInt({ value }: { value: number }) {
  const reduced = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => true);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (value <= 0 || reduced) return;
    let raf = 0;
    const start = performance.now();
    const dur = 420;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(eased * value));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  const shown = value <= 0 ? 0 : reduced ? value : display;
  return <>{shown.toLocaleString("id-ID")}</>;
}
