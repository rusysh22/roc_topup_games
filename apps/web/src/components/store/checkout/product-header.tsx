import { Building2, Clock, Flame, Globe, RotateCcw, ShieldCheck, Star, Zap } from "lucide-react";
import Link from "next/link";
import { MetaItem, MetaRow } from "@/components/ui/meta";
import { ScrollStrip } from "@/components/ui/scroll-strip";

import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";
import { formatInteger, formatScaled, formatSoldCount } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { Flag, regionName } from "@/components/ui/flag";
import type { ProductDetail } from "@/server/catalog/product";

import { GameCover } from "../game-card";
import { contentLocale } from "@/i18n/config";

/**
 * Header produk — 02 §6.3, mockup `.ph`. Sampul 96px (3:4) terbuka dari kiri (C1, 360ms),
 * nama h1 28/36, publisher + badge pengiriman, 2 jaminan bergaris di kanan (disembunyikan
 * ≤960px seperti mockup). Rating dan jumlah terjual (D-073) hanya tampil bila ada datanya.
 */
export function ProductHeader({ product, locale }: { product: ProductDetail; locale: Locale }) {
  const t = createTranslator(locale);
  const auto = product.delivery === "AUTO";

  return (
    // Feedback R11: sampul per game — art game diburamkan sebagai latar, memudar ke warna latar
    // tema (terang/gelap) sehingga tiap game punya nuansa warnanya sendiri, tidak hitam polos.
    <section
      data-fx-top
      data-testid="product-hero"
      className="relative isolate mt-4 overflow-hidden border border-steel px-5 pt-16 pb-5 max-[600px]:p-4"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-carbon">
        {product.coverUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- media CMS lokal, dekoratif */}
            <img
              src={product.coverUrl}
              alt=""
              className="absolute inset-0 size-full scale-125 object-cover opacity-70 blur-2xl saturate-150"
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- media CMS lokal, dekoratif */}
            <img
              src={product.coverUrl}
              alt=""
              className="absolute inset-y-0 right-0 h-full w-3/5 object-cover opacity-45 game-hero-mask max-[600px]:w-full max-[600px]:opacity-30"
            />
          </>
        ) : (
          <div className="game-hero-empty absolute inset-0" />
        )}
        <div className="game-hero-fade absolute inset-0" />
        <div className="grid-texture absolute inset-0 opacity-40" />
      </div>
      <div className="flex items-end gap-5 max-[600px]:items-center max-[600px]:gap-4">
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
          {/* HP: penerbit satu baris penuh (dipotong "…"), lalu pengiriman + rating sebaris dengan
            pemisah — tidak ada garis pemisah yang menggantung di awal baris (R12). */}
          <MetaRow className="mt-1.5 gap-x-3 text-[13px] leading-5 text-fog min-[601px]:gap-x-0">
            {product.publisher ? (
              <MetaItem
                className="max-[600px]:w-full"
                icon={<Building2 size={14} strokeWidth={1.75} />}
              >
                <span className="truncate">{product.publisher}</span>
              </MetaItem>
            ) : null}
            <MetaItem
              className={cx(
                auto ? "text-volt" : "text-bone",
                product.publisher && "max-[600px]:ml-0! max-[600px]:border-l-0! max-[600px]:pl-0!",
              )}
              icon={
                auto ? <Zap size={14} strokeWidth={1.75} /> : <Clock size={14} strokeWidth={1.75} />
              }
            >
              {t(`checkout.delivery.${product.delivery}`)}
            </MetaItem>
            {product.rating.count > 0 ? (
              <span
                className="inline-flex items-center gap-1 text-bone max-[600px]:ml-0! max-[600px]:border-l-0! max-[600px]:pl-0!"
                data-testid="product-rating"
              >
                <Star size={14} className="fill-gold text-gold" aria-hidden="true" />
                <span className="font-semibold text-gold">
                  {formatScaled(product.rating.averageX10, 1, locale)}
                </span>
                <span className="text-fog">({formatInteger(product.rating.count, locale)})</span>
              </span>
            ) : null}
            {product.successCount > 0 ? (
              <span
                className="num inline-flex items-center gap-1.5 font-normal whitespace-nowrap text-orange max-[600px]:ml-0! max-[600px]:border-l-0! max-[600px]:pl-0!"
                data-testid="product-sold"
              >
                <Flame size={14} strokeWidth={1.75} aria-hidden="true" />
                {t("checkout.sold", { n: formatSoldCount(product.successCount) })}
              </span>
            ) : null}
          </MetaRow>
        </div>
        <ul
          aria-label={t("checkout.guarantee.label")}
          className="ml-auto flex text-[13px] leading-5 text-fog max-[960px]:hidden [&>li+li]:ml-4 [&>li+li]:border-l [&>li+li]:border-steel [&>li+li]:pl-4"
        >
          <li className="flex items-center gap-1.5">
            <ShieldCheck size={16} strokeWidth={1.75} className="text-volt" aria-hidden="true" />
            {t("checkout.guarantee.secure")}
          </li>
          <li className="flex items-center gap-1.5">
            <RotateCcw size={16} strokeWidth={1.75} className="text-volt" aria-hidden="true" />
            {t("checkout.guarantee.refund")}
          </li>
        </ul>
      </div>
      {/* Region di barisnya sendiri, selebar kartu, digeser bila tidak muat (D-069). */}
      {product.regions.length > 1 ? (
        <nav
          aria-label={t("checkout.region.label")}
          className="mt-4 border-t border-steel pt-3"
          data-testid="region-switch"
        >
          <span className="mb-2 block text-[12px] text-fog">{t("checkout.region.label")}</span>
          <ScrollStrip prevLabel={t("checkout.region.prev")} nextLabel={t("checkout.region.next")}>
            {product.regions.map((r) => (
              <li key={r.slug} className="flex-none">
                <Link
                  href={localePath(locale, `/topup/${r.slug}`)}
                  aria-current={r.current ? "page" : undefined}
                  className={cx(
                    "flex h-9 items-center gap-2 border px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-[140ms]",
                    r.current
                      ? "border-volt bg-volt text-volt-ink"
                      : "border-steel bg-carbon text-bone hover:border-fog",
                  )}
                >
                  <RegionMark region={r.region} />
                  {regionLabel(r.region, locale) || r.name[contentLocale(locale)]}
                </Link>
              </li>
            ))}
          </ScrollStrip>
        </nav>
      ) : null}
    </section>
  );
}

const isCountry = (region: string) => /^[a-z]{2}$/i.test(region.trim());

/** Label region: kode negara → nama negara terlokalisasi; selain itu teks apa adanya. */
function regionLabel(region: string, locale: Locale): string {
  return isCountry(region) ? regionName(region, locale) : region.trim();
}

function RegionMark({ region }: { region: string }) {
  return isCountry(region) ? (
    <Flag iso={region} className="text-[14px]" />
  ) : (
    <Globe size={14} strokeWidth={1.5} aria-hidden="true" />
  );
}
