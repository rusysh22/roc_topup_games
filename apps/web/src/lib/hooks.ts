"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";

/* ------------------------------------------------------------------
   Jam bersama (detik). Satu interval untuk semua Countdown di halaman.
   Server snapshot = null → render pertama di klien sama dengan HTML server
   (tanpa hydration mismatch), lalu langsung berganti ke waktu nyata.
   ------------------------------------------------------------------ */
const clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | null = null;

function subscribeClock(listener: () => void) {
  clockListeners.add(listener);
  if (clockTimer === null) {
    clockTimer = setInterval(() => clockListeners.forEach((l) => l()), 1000);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockTimer !== null) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Waktu sekarang dalam detik epoch; `null` saat render server/hidrasi. */
export function useNowSeconds(): number | null {
  return useSyncExternalStore(subscribeClock, nowSeconds, () => null);
}

/* ------------------------------------------------------------------
   prefers-reduced-motion (08 §1). Server snapshot = false.
   ------------------------------------------------------------------ */
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReduced(listener: () => void) {
  const mql = window.matchMedia(REDUCED_QUERY);
  mql.addEventListener("change", listener);
  return () => mql.removeEventListener("change", listener);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false,
  );
}

/**
 * Menjalankan `onReset` saat form di-reset (tombol Buang, atau React sesudah server action).
 * React me-reset form SEBELUM effect komponen memakai nilai baru dari server, jadi callback
 * ditunda sampai commit selesai dan selalu versi terbaru. Tanpa ini pilihan yang baru disimpan
 * tampak kembali ke nilai lama.
 */
export function useFormReset(ref: RefObject<HTMLElement | null>, onReset: () => void): void {
  const latest = useRef(onReset);
  useLayoutEffect(() => {
    latest.current = onReset;
  });
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    let timer = 0;
    const handle = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => latest.current(), 0);
    };
    form.addEventListener("reset", handle);
    return () => {
      window.clearTimeout(timer);
      form.removeEventListener("reset", handle);
    };
  }, [ref]);
}
