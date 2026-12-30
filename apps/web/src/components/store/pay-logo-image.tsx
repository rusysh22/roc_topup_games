"use client";

import { useCallback, useState } from "react";

import { cx } from "@/lib/cx";
import { isBlackLogo } from "@/lib/logo-tone";

const SAMPLE_PX = 48;
/** Hasil per URL: logo yang sama tampil berkali-kali di pita footer. */
const cache = new Map<string, boolean>();

function readTone(img: HTMLImageElement): boolean {
  const known = cache.get(img.src);
  if (known !== undefined) return known;
  let black = false;
  try {
    const scale = SAMPLE_PX / Math.max(img.naturalWidth, img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0, w, h);
      black = isBlackLogo(ctx.getImageData(0, 0, w, h).data);
    }
  } catch {
    // Gambar dari domain lain tidak bisa dibaca → tampil tanpa cahaya.
  }
  cache.set(img.src, black);
  return black;
}

/** Logo metode bayar; hanya logo hitam yang mendapat cahaya putih di tema gelap (D-060). */
export function PayLogoImage({ src, name }: { src: string; name: string }) {
  const [black, setBlack] = useState(false);
  // Gambar bisa selesai dimuat sebelum hidrasi, sehingga `onLoad` tidak terpanggil.
  const ref = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setBlack(readTone(img));
  }, []);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- logo metode dari media CMS
    <img
      ref={ref}
      src={src}
      alt={name}
      loading="lazy"
      onLoad={(e) => setBlack(readTone(e.currentTarget))}
      className={cx("size-full object-contain", black && "logo-glow")}
    />
  );
}
