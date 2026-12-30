"use client";

import { useEffect } from "react";

const TEXT_INPUT =
  'textarea, select, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="button"]):not([type="submit"]):not([type="range"]):not([type="hidden"])';
/** Tinggi layar turun lebih dari ini = keyboard HP sedang terbuka (bukan sekadar bilah alamat). */
const KEYBOARD_PX = 140;
const GAP = 12;

/** Leluhur terdekat yang bisa digulung (isi dialog / panel); `null` = halaman. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const overflow = getComputedStyle(p).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && p.scrollHeight > p.clientHeight + 1)
      return p;
  }
  return null;
}

/**
 * HP: saat keyboard muncul, isian yang sedang diketik digeser ke area yang masih terlihat (D-069).
 * Memakai `visualViewport`, karena iOS tidak mengubah tinggi halaman ketika keyboard naik.
 * Selama keyboard terbuka `<html data-keyboard>` menyembunyikan bilah bawah (`.hide-on-keyboard`).
 */
export function KeyboardFocus() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv || !window.matchMedia("(pointer: coarse)").matches) return;
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let width = window.innerWidth;
    let full = vv.height;

    const field = () => {
      const el = document.activeElement;
      return el instanceof HTMLElement && el.matches(TEXT_INPUT) ? el : null;
    };

    const reveal = () => {
      const el = field();
      if (!el || root.dataset.keyboard === undefined) return;
      const header = document.querySelector("header")?.getBoundingClientRect();
      const inDialog = el.closest("dialog") !== null;
      const top = vv.offsetTop + (inDialog || !header ? 0 : Math.max(0, header.bottom));
      const bottom = vv.offsetTop + vv.height;
      const box = el.getBoundingClientRect();
      if (box.top >= top + GAP && box.bottom <= bottom - GAP) return;
      // Sedikit di atas tengah: label tetap terlihat, pesan bantuan di bawah isian juga.
      const target = top + (bottom - top) * 0.4;
      const delta = box.top + Math.min(box.height, bottom - top) / 2 - target;
      (scrollParent(el) ?? window).scrollBy({
        top: delta,
        behavior: reduced.matches ? "auto" : "smooth",
      });
    };

    const update = () => {
      // Layar diputar → ukuran acuan dihitung ulang.
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        full = vv.height;
      }
      // Cubit-perbesar juga mengecilkan `visualViewport`; itu bukan keyboard.
      if (vv.scale > 1.05) return;
      full = Math.max(full, vv.height);
      if (field() && full - vv.height > KEYBOARD_PX) root.dataset.keyboard = "open";
      else delete root.dataset.keyboard;
      window.clearTimeout(timer);
      timer = window.setTimeout(reveal, 80);
    };
    // Pindah isian saat keyboard sudah terbuka: ukuran layar tidak berubah, jadi periksa sendiri.
    const onFocus = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(update, 250);
    };

    vv.addEventListener("resize", update);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onFocus);
    return () => {
      window.clearTimeout(timer);
      vv.removeEventListener("resize", update);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onFocus);
      delete root.dataset.keyboard;
    };
  }, []);
  return null;
}
