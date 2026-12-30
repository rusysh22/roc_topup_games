"use client";

import { useEffect, useState } from "react";

import { ButtonLink } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import type { Banner } from "./types";
import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

const SLIDE_MS = 6000;

/**
 * Banner promo — 07 §8, H1/H2 (mockup `.banner`, `.segs`).
 * Ganti otomatis tiap 6 dtk: slide geser 500ms + Ken Burns 1.0→1.03 pada slide aktif;
 * segmen indikator terisi hijau selama 6 dtk. Hover/fokus menjeda (WCAG 2.2.2).
 * Reduced motion: ganti instan tanpa zoom, segmen aktif penuh statis (via motion.css).
 */
export function HeroBanner({ banners, locale }: { banners: readonly Banner[]; locale: Locale }) {
  const t = createTranslator(locale);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = banners.length;

  useEffect(() => {
    if (paused || count < 2) return;
    const timer = setTimeout(() => setActive((i) => (i + 1) % count), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [active, paused, count]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <section
        aria-roledescription="carousel"
        aria-label={t("home.promoRegion")}
        data-fx-top
        className="theme-dark relative aspect-[16/6] overflow-hidden border border-steel bg-carbon max-[600px]:aspect-[4/3]"
      >
        <div
          className="flex h-full transition-transform duration-500 ease-out"
          style={{ transform: `translateX(${-active * 100}%)` }}
        >
          {banners.map((banner, index) => {
            const [before, accent, after] = banner.title[contentLocale(locale)];
            const current = index === active;
            return (
              <div
                key={banner.id}
                role="group"
                aria-roledescription="slide"
                aria-label={t("home.slideLabel", { current: index + 1, total: count })}
                aria-hidden={!current}
                inert={!current}
                className="relative h-full w-full shrink-0 overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className={cx(
                    "absolute inset-0",
                    banner.imageUrl ? "bg-cover bg-center" : "art-banner",
                    current && "animate-[ken-burns_6s_linear_infinite_alternate]",
                  )}
                  style={
                    banner.imageUrl ? { backgroundImage: `url(${banner.imageUrl})` } : undefined
                  }
                />
                {banner.imageUrl ? (
                  <div aria-hidden="true" className="hero-shade absolute inset-0" />
                ) : null}
                <div aria-hidden="true" className="grid-texture absolute inset-0" />
                <div
                  aria-hidden="true"
                  className={cx(
                    "text-outline-steel absolute right-10 bottom-6 text-[120px] leading-none font-bold tracking-[-0.04em] max-[600px]:right-4 max-[600px]:text-[72px]",
                    banner.imageUrl && "opacity-30",
                  )}
                >
                  {banner.big}
                </div>
                <div className="absolute top-1/2 left-10 max-w-[56%] -translate-y-1/2 max-[600px]:left-5 max-[600px]:max-w-[80%]">
                  <Tag tone="peach">{banner.tag[contentLocale(locale)]}</Tag>
                  <h2 className="t-display mt-2.5 mb-3 [text-shadow:0_1px_14px_rgb(0_0_0/0.65)]">
                    {before}
                    <em className="text-volt not-italic">{accent}</em>
                    {after}
                  </h2>
                  <ButtonLink href={localePath(locale, banner.href)}>
                    {banner.cta[contentLocale(locale)]}
                  </ButtonLink>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {count > 1 ? (
        <div className="mt-1 flex justify-center gap-1.5">
          {banners.map((banner, index) => {
            const current = index === active;
            return (
              <button
                key={banner.id}
                type="button"
                aria-label={t("home.slideLabel", { current: index + 1, total: count })}
                aria-current={current || undefined}
                onClick={() => setActive(index)}
                className="group py-2"
              >
                <span className="relative block h-[3px] w-14 overflow-hidden bg-steel group-hover:bg-fog">
                  {current ? (
                    <span
                      key={`${banner.id}-${active}`}
                      className="absolute inset-0 origin-left bg-volt animate-[seg-fill_6s_linear_forwards]"
                      style={{ animationPlayState: paused ? "paused" : "running" }}
                    />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
