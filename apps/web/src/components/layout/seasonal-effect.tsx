"use client";

import type { CSSProperties } from "react";
import { useEffect } from "react";

import type { StoreEffect } from "@/lib/store-effects";

/**
 * Efek dekoratif toko (D-048), diatur di CMS › Setelan toko. Lapisan `fixed` di atas konten,
 * `pointer-events: none` + `aria-hidden` (tidak mengganggu klik & pembaca layar), maks 28
 * partikel CSS (tanpa canvas, ringan di HP). `prefers-reduced-motion` → disembunyikan (CSS).
 * Posisi partikel deterministik (bukan Math.random) agar HTML server = klien.
 * `data-fx` di <html> dipakai CSS untuk efek neon pada elemen yang ada.
 */
const COUNT: Record<Exclude<StoreEffect, "none" | "neon">, number> = {
  christmas: 28,
  newyear: 24,
  ramadan: 18,
  sakura: 20,
};

/** Pseudo-acak deterministik 0..1 dari indeks (hash sederhana). */
function rand(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function SeasonalEffect({ effect }: { effect: StoreEffect }) {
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

  if (effect === "none") return null;

  if (effect === "neon") {
    return (
      <div aria-hidden="true" className="fx-layer" data-testid="store-effect" data-effect="neon">
        <span className="fx-orb fx-orb-a" />
        <span className="fx-orb fx-orb-b" />
      </div>
    );
  }

  const n = COUNT[effect];
  return (
    <div aria-hidden="true" className="fx-layer" data-testid="store-effect" data-effect={effect}>
      {Array.from({ length: n }, (_, i) => {
        const style = {
          "--x": `${Math.round(rand(i, 1) * 100)}vw`,
          "--drift": `${Math.round((rand(i, 2) - 0.5) * 120)}px`,
          "--dur": `${(effect === "ramadan" ? 3 : 9) + rand(i, 3) * 8}s`,
          "--delay": `${-rand(i, 4) * 16}s`,
          "--size": `${Math.round(4 + rand(i, 5) * (effect === "christmas" ? 6 : 8))}px`,
          "--y": `${Math.round(rand(i, 6) * 85)}vh`,
          "--spin": `${Math.round(rand(i, 7) * 720 - 360)}deg`,
        } as CSSProperties;
        return <span key={i} className={`fx-p fx-${effect} fx-v${i % 3}`} style={style} />;
      })}
    </div>
  );
}
