import { ChevronRight, Megaphone, Star, Zap } from "lucide-react";
import Link from "next/link";

import { CountUp } from "@/components/ui/count-up";
import { Countdown } from "@/components/ui/countdown";
import { Tag } from "@/components/ui/tag";
import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { discountPercent, formatInteger, formatMoney, formatScaled } from "@/lib/format";
import { relativeAgo, type RecentTransaction } from "@/lib/recent-transactions";
import { localePath } from "@/lib/routes";
import type { HomeAnnouncement } from "@/server/catalog/storefront";

import type { FlashItem, HotItem, TrustData } from "./types";

/** Kotak inisial 40×40 (mockup `.thumb`) — ikon game sampai aset resmi tersedia. */
function Thumb({ initials }: { initials: string }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-10 shrink-0 place-items-center bg-graphite text-[12px] font-bold text-fog"
    >
      {initials}
    </span>
  );
}

/** Strip pengumuman aktif dari CMS (HOME-01/konten). */
export function AnnouncementBar({
  items,
  locale,
}: {
  items: readonly HomeAnnouncement[];
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const first = items[0];
  if (!first) return null;
  const text = first.text[contentLocale(locale)] || first.text.id;
  const toneBorder =
    first.tone === "peach"
      ? "border-l-peach"
      : first.tone === "fog"
        ? "border-l-fog"
        : "border-l-volt";
  const toneIcon =
    first.tone === "peach" ? "text-peach" : first.tone === "fog" ? "text-fog" : "text-volt";

  return (
    <section aria-label={t("home.announcementLabel")} className="mt-4">
      <div
        className={cx(
          "flex items-center gap-2.5 border border-steel border-l-2 bg-graphite px-3.5 py-2 text-[13px]",
          toneBorder,
        )}
      >
        <Megaphone size={15} className={cx("shrink-0", toneIcon)} aria-hidden="true" />
        {first.href ? (
          <Link
            href={localePath(locale, first.href.replace(/^\//, ""))}
            className="min-w-0 flex-1 truncate transition-colors hover:text-volt"
          >
            {text}
          </Link>
        ) : (
          <span className="min-w-0 flex-1 truncate">{text}</span>
        )}
      </div>
    </section>
  );
}

/** Flash sale (mockup `.flash`, H3/H4): countdown hingga akhir periode / tengah malam WIB + kartu kuota. */
export function FlashSale({
  items,
  endsAt,
  locale,
}: {
  items: readonly FlashItem[];
  endsAt?: string | null;
  locale: Locale;
}) {
  const t = createTranslator(locale);
  return (
    <section
      aria-labelledby="flash-title"
      className="mt-10 border border-steel bg-carbon p-5 max-[600px]:p-4"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="flash-title" className="t-h2 flex items-center gap-3">
            <Tag tone="peach">{t("home.flashSale")}</Tag>
            {t("home.endsIn")}
          </h2>
          <Countdown
            deadline={endsAt ? { at: endsAt } : { endOfDay: "Asia/Jakarta" }}
            locale={locale}
            label={`${t("home.flashSale")} ${t("home.endsIn").toLowerCase()}`}
          />
        </div>
        <Link
          href={localePath(locale, "promo")}
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-fog transition-colors hover:text-volt"
        >
          <span>{t("home.seeAll")}</span>
          <ChevronRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <ul className="grid grid-cols-4 gap-3 max-[960px]:grid-cols-2">
        {items.map((item, idx) => {
          const sold = item.stockTotal - item.stockLeft;
          const soldPct = Math.round((sold / item.stockTotal) * 100);
          const off = discountPercent(item.price, item.compareAt);
          return (
            <li key={`${item.slug}-${idx}`} className="cf">
              <Link
                href={localePath(locale, `/topup/${item.slug}`)}
                className="in group block p-3.5"
              >
                <span className="block text-[13px] leading-5 text-fog">{item.game}</span>
                <span className="block transition-colors duration-[140ms] group-hover:text-volt">
                  {item.item[contentLocale(locale)]}
                </span>
                <span className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-[18px] font-bold">
                  {formatMoney(item.price, locale)}
                  <span className="text-[13px] leading-5 font-normal text-fog line-through">
                    {formatMoney(item.compareAt, locale)}
                  </span>
                  {off > 0 ? (
                    <span className="text-[13px] leading-5 font-semibold text-peach">-{off}%</span>
                  ) : null}
                </span>
                <span className="relative mt-2.5 block h-1 bg-steel" aria-hidden="true">
                  <span
                    className="absolute inset-y-0 left-0 origin-left bg-peach animate-[seg-fill_600ms_var(--ease-out)]"
                    style={{ width: `${soldPct}%` }}
                  />
                </span>
                <span className="mt-1 block text-[13px] leading-5 text-fog">
                  {t("home.stock", {
                    left: formatInteger(item.stockLeft, locale),
                    total: formatInteger(item.stockTotal, locale),
                  })}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Terlaris bulan ini (mockup `.hot-grid`, 07 §7 HotProductRow). */
export function HotProducts({ items, locale }: { items: readonly HotItem[]; locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <section aria-labelledby="hot-title" className="mt-10">
      <h2 id="hot-title" className="t-h2 mb-4">
        {t("home.hotTitle")}
      </h2>
      <ul className="grid grid-cols-4 gap-2 max-[960px]:grid-cols-2 max-[600px]:grid-cols-1">
        {items.map((item) => (
          <li key={item.slug}>
            <Link
              href={localePath(locale, `/topup/${item.slug}`)}
              className="group flex items-center gap-3 border border-l-2 border-steel bg-carbon px-3.5 py-2.5 transition-colors duration-[140ms] hover:border-l-volt"
            >
              <Thumb initials={item.initials} />
              <span className="min-w-0">
                <span className="block font-semibold">{item.name}</span>
                <span className="block text-[13px] leading-5 text-fog">
                  {item.detail[contentLocale(locale)]}
                </span>
              </span>
              <ChevronRight
                size={18}
                strokeWidth={1.5}
                className="ml-auto shrink-0 text-ash transition-colors group-hover:text-volt"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Angka kepercayaan (mockup `.trust`, H9). */
export function TrustBar({ data, locale }: { data: TrustData; locale: Locale }) {
  const t = createTranslator(locale);
  const cell = "border-steel px-6 py-5 max-[600px]:px-4";
  const big = "block text-[26px] leading-8 font-bold tracking-[-0.01em]";
  const caption = "text-[13px] leading-5 text-fog";

  return (
    <section
      aria-label={t("home.trustLabel")}
      className="mt-12 grid grid-cols-4 border border-steel max-[600px]:grid-cols-2"
    >
      <div className={`${cell} border-r max-[600px]:border-b`}>
        <b className={big}>
          <CountUp value={data.transactions} locale={locale} />
        </b>
        <span className={caption}>{t("home.trustTransactions")}</span>
      </div>
      <div className={`${cell} border-r max-[600px]:border-r-0 max-[600px]:border-b`}>
        <b className={big}>
          <CountUp value={data.avgDeliverySeconds} locale={locale} /> {t("home.trustSeconds")}
        </b>
        <span className={caption}>{t("home.trustDelivery")}</span>
      </div>
      <div className={`${cell} border-r`}>
        <b className={`${big} flex items-center gap-1.5`}>
          {formatScaled(data.ratingX10, 1, locale)}
          <span className="text-fog">/ 5</span>
          <Star size={18} strokeWidth={1.5} className="text-fog" aria-hidden="true" />
        </b>
        <span className={caption}>
          {t("home.trustRating", { count: formatInteger(data.reviews, locale) })}
        </span>
      </div>
      <div className={cell}>
        <b className={big}>
          <CountUp value={data.paymentMethods} locale={locale} />
        </b>
        <span className={caption}>{t("home.trustMethods")}</span>
      </div>
    </section>
  );
}

/** Transaksi terbaru (paket 360X): 10 order sukses terakhir, nama pembeli disamarkan. */
export function RecentTransactions({
  items,
  locale,
}: {
  items: readonly RecentTransaction[];
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const lang = locale === "id" ? "id" : "en";
  return (
    <section aria-labelledby="recent-title" className="mt-10">
      <h2 id="recent-title" className="t-h2 mb-4 flex items-center gap-2">
        <Zap size={20} strokeWidth={1.5} className="text-volt" aria-hidden="true" />
        {t("home.recentTitle")}
      </h2>
      <ul className="grid grid-cols-2 gap-2 max-[600px]:grid-cols-1">
        {items.map((item, index) => {
          const ago = relativeAgo(item.minutesAgo);
          return (
            <li
              key={`${item.gameSlug}-${index}`}
              className="flex items-center gap-3 border border-steel bg-carbon px-3.5 py-2.5"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] leading-5">
                  <b className="font-semibold">{item.buyer}</b>{" "}
                  <span className="text-fog">{t("home.recentBought")}</span> {item.skuName[lang]}
                </span>
                <Link
                  href={localePath(locale, `/topup/${item.gameSlug}`)}
                  className="block truncate text-[13px] leading-5 text-fog hover:text-volt"
                >
                  {item.gameName[lang]}
                </Link>
              </span>
              <span className="shrink-0 text-[12px] leading-4 text-fog">
                {t(`home.recentAgo.${ago.key}`, { n: ago.n })}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
