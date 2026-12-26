"use client";

import { useEffect, useRef } from "react";

import type { StoreEffect } from "@/lib/store-effects";

import { startFx } from "./fx-engine";

/**
 * Efek dekoratif toko (D-048, R8), diatur di CMS › Setelan toko. Lapisan `fixed` di atas
 * konten, `pointer-events: none` + `aria-hidden` (tidak mengganggu klik & pembaca layar).
 * Animasi interaktif digambar `fx-engine` di satu canvas (salju menyibak dari kursor &
 * menumpuk di kartu, kembang api saat klik, dst.). `prefers-reduced-motion` → tidak dimulai
 * dan lapisannya disembunyikan (CSS). `data-fx` di <html> dipakai CSS untuk aksen neon.
 */
export function SeasonalEffect({ effect }: { effect: StoreEffect }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (effect === "none") {
      delete root.dataset.fx;
      return;
    }
    root.dataset.fx = effect;
    return () => {
      delete root.dataset.fx;
    };
  }, [effect]);

  useEffect(() => {
    if (effect === "none" || !canvasRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return startFx(canvasRef.current, effect);
  }, [effect]);

  if (effect === "none") return null;

  return (
    <div aria-hidden="true" className="fx-layer" data-testid="store-effect" data-effect={effect}>
      {effect === "neon" ? (
        <>
          <span className="fx-orb fx-orb-a" />
          <span className="fx-orb fx-orb-b" />
        </>
      ) : null}
      <canvas ref={canvasRef} className="fx-canvas" />
    </div>
  );
}
