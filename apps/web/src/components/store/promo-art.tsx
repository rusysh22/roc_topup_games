import type { ReactNode } from "react";

import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatInteger, formatMoney } from "@/lib/format";
import { mentionsPromoValue } from "@/lib/promo-text";
import type { HomePromo } from "@/server/promo/home-promos";

/** Bagian kartu promo yang sama di beranda (tiket mini) dan halaman promo (tiket penuh), D-065. */

export function promoValue(p: HomePromo, locale: Locale): string {
  return p.type === "PERCENT"
    ? `${formatInteger(Math.round(Number(p.value) / 10) / 10, locale)}%`
    : formatMoney(p.value, locale);
}

/** Gambar unggahan admin → sampul game yang berlaku → pola ungu; selalu ditimpa gradasi merek. */
export function PromoArt({
  promo: p,
  className,
  children,
}: {
  promo: HomePromo;
  className?: string;
  children: ReactNode;
}) {
  const images = p.imageUrl
    ? [p.imageUrl]
    : p.games.flatMap((g) => (g.coverUrl ? [g.coverUrl] : [])).slice(0, 3);
  return (
    <span className={cx("relative isolate block overflow-hidden", className)}>
      {images.length ? (
        <span
          aria-hidden="true"
          className={cx(
            "absolute inset-y-0 right-0 -z-10 flex",
            p.imageUrl ? "left-0" : "left-1/4",
          )}
        >
          {images.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- media CMS lokal, dekoratif
            <img
              key={src}
              src={src}
              alt=""
              className="h-full min-w-0 flex-1 object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ))}
        </span>
      ) : (
        <span aria-hidden="true" className="promo-ticket-empty absolute inset-0 -z-10" />
      )}
      <span aria-hidden="true" className="promo-ticket-shade absolute inset-0 -z-10" />
      <span aria-hidden="true" className="grid-texture absolute inset-0 -z-10 opacity-40" />
      {children}
    </span>
  );
}

/**
 * Kalimat admin untuk bawah gambar; kosong bila hanya mengulang nilai yang sudah ada di gambar
 * (syarat min. belanja dsb. ditampilkan dari aturan promo).
 */
export function promoNote(p: HomePromo, locale: Locale): string {
  const text = p.description[contentLocale(locale)];
  return mentionsPromoValue(text) ? "" : text;
}

/** Sisa stok + batang; tidak tampil bila kuota tak terbatas atau dimatikan admin. */
export function PromoStock({ promo: p, locale }: { promo: HomePromo; locale: Locale }) {
  if (!p.stock) return null;
  const t = createTranslator(locale);
  const { left, total } = p.stock;
  return (
    <span className="block" data-testid={`promo-stock-${p.code}`}>
      <span aria-hidden="true" className="block h-1 bg-steel">
        <span
          className="block h-full bg-peach"
          style={{ width: `${Math.max(2, Math.round((left / total) * 100))}%` }}
        />
      </span>
      <span className="mt-1 block text-[12px] leading-4 font-semibold text-peach">
        {t("home.stock", {
          left: formatInteger(left, locale),
          total: formatInteger(total, locale),
        })}
      </span>
    </span>
  );
}
