import { Clock, RotateCcw, ShieldCheck, Star, Zap } from "lucide-react";

import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";
import { formatInteger, formatScaled } from "@/lib/format";
import type { ProductDetail } from "@/server/catalog/product";

import { GameCover } from "../game-card";
import { contentLocale } from "@/i18n/config";

/**
 * Header produk — 02 §6.3, mockup `.ph`. Sampul 96px (3:4) terbuka dari kiri (C1, 360ms),
 * nama h1 28/36, publisher + badge pengiriman, 2 jaminan bergaris di kanan (disembunyikan
 * ≤960px seperti mockup). Rating & angka terjual belum ada sumber data → tidak ditampilkan.
 */
export function ProductHeader({ product, locale }: { product: ProductDetail; locale: Locale }) {
  const t = createTranslator(locale);
  const auto = product.delivery === "AUTO";

  return (
    <section className="mt-6 flex items-end gap-5 border-b border-steel pb-6">
      <div className="w-24 flex-none animate-[reveal-x_var(--dur-slow)_var(--ease-out)] max-[600px]:w-20">
        <GameCover
          product={product}
          zoomOnHover={false}
          className="[&_div.text-outline]:text-[28px]"
        />
      </div>
      <div className="min-w-0">
        <h1 className="text-[28px] leading-9 font-bold tracking-[-0.015em] max-[600px]:text-[22px] max-[600px]:leading-[30px]">
          {product.name[contentLocale(locale)]}
        </h1>
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-fog">
          {product.publisher ? <span>{product.publisher}</span> : null}
          <span className={cx("flex items-center gap-1.5", auto ? "text-volt" : "text-bone")}>
            {auto ? (
              <Zap size={14} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
            )}
            {t(`checkout.delivery.${product.delivery}`)}
          </span>
          {product.rating.count > 0 ? (
            <span className="flex items-center gap-1 text-bone" data-testid="product-rating">
              <Star size={14} className="fill-volt text-volt" aria-hidden="true" />
              <span className="font-semibold">
                {formatScaled(product.rating.averageX10, 1, locale)}
              </span>
              <span className="text-fog">({formatInteger(product.rating.count, locale)})</span>
            </span>
          ) : null}
        </div>
      </div>
      <ul
        aria-label={t("checkout.guarantee.label")}
        className="ml-auto flex gap-5 text-[13px] leading-5 text-fog max-[960px]:hidden"
      >
        <li className="flex items-center gap-1.5">
          <ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" />
          {t("checkout.guarantee.secure")}
        </li>
        <li className="flex items-center gap-1.5">
          <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
          {t("checkout.guarantee.refund")}
        </li>
      </ul>
    </section>
  );
}
