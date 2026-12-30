import Link from "next/link";

import { Globe } from "lucide-react";

import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";
import { Flag } from "@/components/ui/flag";

import { localized, type Product } from "./types";

/**
 * Sampul game placeholder (mockup `.gc .cv`): rasio 3:4, chamfer 12px, pola garis + inisial
 * bergaris, label region `micro` di kiri bawah. Diganti gambar resmi setelah OI-05.
 */
export function GameCover({
  product,
  className,
  zoomOnHover = true,
  regionLabel,
}: {
  product: Pick<Product, "art" | "initials" | "region" | "coverUrl">;
  className?: string;
  zoomOnHover?: boolean;
  /** Menggantikan bendera, mis. "5 region" untuk game dengan beberapa region (D-063). */
  regionLabel?: string;
}) {
  return (
    <div
      className={cx(
        "cut-glow chamfer-cover relative aspect-[3/4] overflow-hidden bg-carbon",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cx(
          `art art-${product.art} absolute inset-0 transition-transform duration-[220ms] ease-out`,
          zoomOnHover && "group-hover:scale-[1.04]",
        )}
      />
      {product.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- media CMS lokal, ukuran sudah dibatasi saat unggah
        <img
          src={product.coverUrl}
          alt=""
          loading="lazy"
          className={cx(
            "absolute inset-0 size-full object-cover transition-transform duration-[220ms] ease-out",
            zoomOnHover && "group-hover:scale-[1.04]",
          )}
        />
      ) : null}
      <div
        aria-hidden="true"
        hidden={Boolean(product.coverUrl)}
        className="text-outline absolute inset-0 grid place-items-center text-[44px] font-bold tracking-[-0.03em] max-[600px]:text-[32px]"
      >
        {product.initials}
      </div>
      {regionLabel || product.region ? (
        <span className="t-micro absolute bottom-2 left-2 flex items-center gap-1 bg-void px-1.5 py-0.5 max-[600px]:bottom-1.5 max-[600px]:left-1.5 max-[600px]:px-1 max-[600px]:py-px max-[600px]:text-[9px]">
          {regionLabel ? (
            <Globe size={11} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Flag iso={product.region!} className="text-[10px]" />
          )}
          {regionLabel ?? product.region}
        </span>
      ) : null}
    </div>
  );
}

/**
 * GameCard — 07 §7, H5–H7. Nama di BAWAH gambar (bukan overlay). Hover: gambar zoom 1.04,
 * chamfer kanan-atas menyala hijau, nama jadi hijau. Tap mobile: scale 0.97.
 * `index` mengatur stagger masuk 30ms (maks 12 kartu).
 */
export function GameCard({
  product,
  locale,
  index = 0,
}: {
  product: Product;
  locale: Locale;
  index?: number;
}) {
  return (
    <Link
      href={localePath(locale, `/topup/${product.slug}`)}
      className="group block opacity-0 animate-[rise_280ms_var(--ease-out)_forwards] active:scale-[0.97] active:transition-transform active:duration-[80ms]"
      style={{ animationDelay: `${Math.min(index, 11) * 30}ms` }}
    >
      <GameCover
        product={product}
        regionLabel={
          (product.regionCount ?? 0) > 1
            ? createTranslator(locale)("gamesPage.regionCount", { n: product.regionCount! })
            : undefined
        }
      />
      <p className="mt-2.5 line-clamp-2 text-[15px] leading-5 font-semibold transition-colors duration-[140ms] group-hover:text-volt max-[600px]:mt-2 max-[600px]:text-[13px] max-[600px]:leading-[18px]">
        {localized(locale, product.name, product.nameEn)}
      </p>
      {product.publisher ? (
        <p className="mt-0.5 truncate text-[13px] leading-5 text-fog max-[600px]:text-[12px]">
          {product.publisher}
        </p>
      ) : null}
    </Link>
  );
}
