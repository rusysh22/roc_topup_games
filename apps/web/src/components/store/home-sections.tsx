import { ChevronRight, Headset, Megaphone, ShieldCheck, Star, Zap } from "lucide-react";
import Link from "next/link";

import { CountUp } from "@/components/ui/count-up";
import { Countdown } from "@/components/ui/countdown";
import { Tag } from "@/components/ui/tag";
import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { discountPercent, formatInteger, formatMoney, formatScaled } from "@/lib/format";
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
  // Feedback R9: latar tint + teks/ikon kontras (biru muda / hijau / merah).
  const tone = {
    info: "border-info/60 bg-info-tint text-info",
    success: "border-success/60 bg-success-tint text-success",
    peach: "border-peach/60 bg-peach-tint text-peach",
  }[first.tone];
  return (
    <section aria-label={t("home.announcementLabel")} className="mt-4">
      <div
        data-tone={first.tone}
        className={cx(
          "flex items-center gap-2.5 border border-l-[3px] px-3.5 py-2 text-[13px] font-semibold",
          tone,
        )}
      >
        <Megaphone size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
        {first.href ? (
          <Link
            href={localePath(locale, first.href.replace(/^\//, ""))}
            className="min-w-0 flex-1 truncate underline-offset-4 hover:underline"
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
      data-fx-top
      className="mt-10 border border-steel bg-carbon p-5 max-[600px]:p-4"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="flash-title" className="t-h2 flex items-center gap-3">
            <Tag tone="peach">{t("home.flashSale")}</Tag>
            {t("home.endsIn")}
          </h2>
          <Countdown
            size="sm"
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

/**
 * Terlaris bulan ini (feedback klien): logo game + nama developer, mis. Mobile Legends · Moonton.
 * Diam, hanya 4 teratas: satu baris di desktop, 2×2 di HP (D-065).
 */
export function HotProducts({ items, locale }: { items: readonly HotItem[]; locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <section aria-labelledby="hot-title" className="mt-10">
      <h2 id="hot-title" className="t-h2 mb-4">
        {t("home.hotTitle")}
      </h2>
      <ul data-testid="hot-list" className="grid grid-cols-4 gap-2.5 max-[960px]:grid-cols-2">
        {items.slice(0, 4).map((item, index) => (
          <li key={item.slug} className="min-w-0">
            <Link
              href={localePath(locale, `/topup/${item.slug}`)}
              className={cx(
                "group relative flex h-full items-center gap-3 overflow-hidden border border-l-2 border-steel bg-carbon p-2.5 pr-3.5 max-[600px]:gap-2.5 max-[600px]:pr-2.5 transition-colors duration-[140ms] hover:border-l-volt",
                index < 3 && `rank-card rank-${index + 1}`,
              )}
            >
              <span className="relative size-12 shrink-0">
                {item.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- media CMS lokal
                  <img
                    src={item.coverUrl}
                    alt=""
                    loading="lazy"
                    className="chamfer-btn size-12 object-cover"
                  />
                ) : (
                  <Thumb initials={item.initials} />
                )}
                <span
                  aria-hidden="true"
                  className={cx(
                    "absolute -top-1 -left-1 grid size-5 place-items-center text-center text-[11px] leading-none font-bold tabular-nums",
                    index < 3 ? `medal medal-${index + 1}` : "bg-volt text-volt-ink",
                  )}
                >
                  {index + 1}
                </span>
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 leading-5 font-semibold transition-colors group-hover:text-volt max-[600px]:text-[13px] max-[600px]:leading-[18px]">
                  {locale !== "id" && item.nameEn ? item.nameEn : item.name}
                </span>
                <span className="block truncate text-[13px] leading-5 text-fog max-[600px]:text-[12px]">
                  {item.publisher || item.detail[contentLocale(locale)]}
                </span>
              </span>
              <ChevronRight
                size={18}
                strokeWidth={1.5}
                className="ml-auto shrink-0 text-ash transition-colors group-hover:text-volt max-[600px]:hidden"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const REASONS = [
  { icon: Zap, title: "home.why.fastTitle", body: "home.why.fastBody" },
  { icon: ShieldCheck, title: "home.why.safeTitle", body: "home.why.safeBody" },
  { icon: Headset, title: "home.why.supportTitle", body: "home.why.supportBody" },
] as const;

/**
 * Kenapa pilih kami + angka kepercayaan (mockup `.trust`, H9; feedback klien). Tiga alasan
 * selalu tampil; baris angka hanya bila ambang transaksi di Setting terpenuhi (`data`).
 */
export function TrustBar({ data, locale }: { data: TrustData | null; locale: Locale }) {
  const t = createTranslator(locale);
  const cell = "border-steel px-6 py-5 max-[600px]:px-4";
  const big = "block text-[26px] leading-8 font-bold tracking-[-0.01em]";
  const caption = "text-[13px] leading-5 text-fog";

  return (
    <section
      aria-labelledby="why-title"
      data-fx-top
      className="mt-12 border border-steel bg-carbon"
    >
      <div className="p-6 max-[600px]:p-4">
        <h2 id="why-title" className="t-h2">
          {t("home.why.title")}
        </h2>
        <ul className="mt-5 grid grid-cols-3 gap-4 max-[900px]:grid-cols-1">
          {REASONS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex items-start gap-3.5">
              <span className="chamfer-btn grid size-11 shrink-0 place-items-center bg-volt-tint text-volt">
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span>
                <b className="block font-semibold">{t(title)}</b>
                <span className="mt-0.5 block text-[13.5px] leading-[21px] text-fog">
                  {t(body)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {data ? (
        <section
          aria-label={t("home.trustLabel")}
          className="grid grid-cols-4 border-t border-steel max-[600px]:grid-cols-2"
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
              <Star
                size={18}
                strokeWidth={1.5}
                className="fill-gold text-gold"
                aria-hidden="true"
              />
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
      ) : null}
    </section>
  );
}
