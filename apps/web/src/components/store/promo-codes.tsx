"use client";

import { ArrowRight, Check, ChevronRight, Copy, TicketPercent } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";

import { Countdown } from "@/components/ui/countdown";
import { Dialog } from "@/components/ui/dialog";
import { InfoTip } from "@/components/ui/info-tip";
import { Marquee } from "@/components/ui/marquee";
import { Tag } from "@/components/ui/tag";
import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import type { HomePromo } from "@/server/promo/home-promos";

import { PromoArt, promoNote, PromoStock, promoValue } from "./promo-art";

/** URL top up dengan kode promo terbawa → di checkout terisi & terpasang otomatis (D-043). */
function topupHref(locale: Locale, slug: string, code: string): Route {
  return `${localePath(locale, `topup/${slug}`)}?promo=${encodeURIComponent(code)}` as Route;
}

/**
 * Kode promo beranda (feedback klien Maple, D-043) — menggantikan blok flash sale di beranda.
 * Kartu: detail di kiri (30%), gambar di kanan (70%) memudar ke warna kartu; di bawah
 * garis sobekan: sisa stok + "Pakai promo" (D-065).
 * Kartu → pop up S&K → tombol top up yang membawa kode ke checkout (terpasang otomatis setelah
 * nominal dipilih). Satu game = satu tombol langsung; banyak game = daftar pilih game.
 */
export function PromoCodes({ promos, locale }: { promos: HomePromo[]; locale: Locale }) {
  const t = createTranslator(locale);
  const [open, setOpen] = useState<string | null>(null);
  const active = promos.find((p) => p.code === open) ?? null;
  const lang = contentLocale(locale);
  // Penanda merah ala flash sale: hitung mundur ke promo yang paling cepat berakhir (bila diaktifkan admin).
  const soonest = promos
    .filter((p) => p.showCountdown)
    .map((p) => p.endsAt)
    .filter((e): e is string => Boolean(e))
    .sort()[0];

  return (
    <section
      aria-labelledby="promo-codes-title"
      data-fx-top
      className="mt-8 border border-steel bg-carbon py-3.5 max-[600px]:py-3"
    >
      {/* Feedback R11: satu baris judul ringkas; petunjuk pindah ke ikon (i). */}
      <div className="mb-3 flex items-center justify-between gap-3 px-4 max-[600px]:mb-2.5 max-[600px]:px-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2
            id="promo-codes-title"
            className="flex items-center gap-2 text-[18px] leading-6 font-semibold tracking-[-0.01em]"
          >
            <TicketPercent size={19} className="text-volt" aria-hidden="true" />
            {t("home.promo.title")}
          </h2>
          <InfoTip label={t("home.promo.title")}>{t("home.promo.subtitle")}</InfoTip>
          {soonest ? (
            <span className="flex items-center gap-1.5 text-[13px] font-semibold">
              <Tag tone="peach">{t("home.promo.tag")}</Tag>
              <Countdown
                size="sm"
                deadline={{ at: soonest }}
                locale={locale}
                label={`${t("home.promo.title")} ${t("home.endsIn").toLowerCase()}`}
              />
            </span>
          ) : (
            <span className="max-[600px]:hidden">
              <Tag tone="peach">{t("home.promo.tag")}</Tag>
            </span>
          )}
        </div>
        <Link
          href={localePath(locale, "promo")}
          className="flex shrink-0 items-center gap-0.5 text-[13px] font-semibold text-fog transition-colors hover:text-volt"
        >
          {t("home.seeAll")}
          <ChevronRight size={15} aria-hidden="true" />
        </Link>
      </div>
      {/* Satu baris berjalan KANAN → KIRI; berhenti saat kursor/fokus di atas kartu. */}
      <Marquee
        minItems={8}
        secondsPerItem={4.5}
        label={t("home.promo.title")}
        itemClassName="mr-2.5 w-[340px] max-[600px]:w-[272px]"
        testId="promo-marquee"
        items={promos.map((p) => ({
          key: p.code,
          node: (
            <button
              type="button"
              onClick={() => setOpen(p.code)}
              data-testid={`home-promo-${p.code}`}
              aria-haspopup="dialog"
              className="ticket group flex h-full w-full text-left max-[600px]:[--art:100px]"
            >
              <span className="ticket-in flex min-w-0 flex-1 flex-col bg-carbon">
                <PromoArt
                  promo={p}
                  covers={1}
                  className="h-[132px] w-full shrink-0 max-[600px]:h-[100px]"
                >
                  <span className="promo-legible flex h-full w-[62%] flex-col items-start justify-between p-3 max-[600px]:w-[70%] max-[600px]:p-2.5">
                    <span className="block">
                      <span className="block text-[11px] leading-4 font-semibold uppercase max-[600px]:sr-only">
                        {t("home.promo.off")}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 whitespace-nowrap max-[600px]:mt-0">
                        <span className="promo-hook num px-2 text-[22px] leading-8 font-bold tracking-[-0.02em] max-[600px]:px-1.5 max-[600px]:text-[18px] max-[600px]:leading-[26px]">
                          {promoValue(p, locale)}
                        </span>
                        {p.type === "PERCENT" && p.maxDiscount > 0n ? (
                          <span className="text-[11px] leading-4 font-semibold">
                            {t("promoPage.ticketUpTo", {
                              amount: formatMoney(p.maxDiscount, locale),
                            })}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <span className="block w-full truncate text-[12.5px] leading-[18px] font-medium">
                      {promoNote(p, locale) ||
                        (p.minSubtotal > 0n
                          ? t("promoPage.minTx", { amount: formatMoney(p.minSubtotal, locale) })
                          : p.scoped && p.games.length
                            ? p.games.map((g) => g.name[lang]).join(", ")
                            : t("home.promo.allGames"))}
                    </span>
                    <span className="block max-w-full truncate border border-dashed border-volt bg-volt-tint px-2 font-mono text-[12.5px] leading-[22px] font-bold text-volt [text-shadow:none]">
                      {p.code}
                    </span>
                  </span>
                </PromoArt>
                <span aria-hidden="true" className="ticket-tear block" />
                <span className="flex w-full flex-1 items-center justify-between gap-3 px-3 py-2.5 max-[600px]:px-2.5 max-[600px]:py-1.5">
                  <PromoStock promo={p} locale={locale} inline />
                  <span className="ml-auto flex shrink-0 items-center gap-1 text-[12.5px] leading-[18px] font-semibold text-volt">
                    {t("home.promo.use")}
                    <ArrowRight
                      size={14}
                      aria-hidden="true"
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </span>
              </span>
            </button>
          ),
        }))}
      />
      {active ? <PromoDialog promo={active} locale={locale} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}

function PromoDialog({
  promo: p,
  locale,
  onClose,
}: {
  promo: HomePromo;
  locale: Locale;
  onClose: () => void;
}) {
  const t = createTranslator(locale);
  const lang = contentLocale(locale);
  const [copied, setCopied] = useState(false);

  const terms: string[] = [];
  if (p.description[lang]) terms.push(p.description[lang]);
  if (p.minSubtotal > 0n)
    terms.push(t("home.promo.terms.min", { amount: formatMoney(p.minSubtotal, locale) }));
  if (p.type === "PERCENT" && p.maxDiscount > 0n)
    terms.push(t("home.promo.terms.max", { amount: formatMoney(p.maxDiscount, locale) }));
  terms.push(
    p.endsAt
      ? t("home.promo.terms.until", { date: formatDateWib(new Date(p.endsAt), locale) })
      : t("home.promo.terms.noEnd"),
  );
  if (p.quotaPerUser > 0)
    terms.push(t("home.promo.terms.perUser", { n: formatInteger(p.quotaPerUser, locale) }));
  if (p.newUserOnly) terms.push(t("home.promo.terms.newUser"));
  if (!p.allowWithFlashSale) terms.push(t("home.promo.terms.noFlash"));
  if (p.methods.length)
    terms.push(
      t("home.promo.terms.methods", { methods: p.methods.map((m) => m[lang]).join(", ") }),
    );
  if (p.scoped && p.games.length)
    terms.push(t("home.promo.terms.games", { games: p.games.map((g) => g.name[lang]).join(", ") }));
  terms.push(t("home.promo.terms.auto"));

  async function copy() {
    try {
      await navigator.clipboard.writeText(p.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard diblokir: kode tetap terlihat & tetap terbawa lewat tombol top up.
    }
  }

  const single = p.games.length === 1 ? p.games[0] : null;
  return (
    <Dialog
      open
      onClose={onClose}
      title={t("home.promo.dialogTitle", { value: promoValue(p, locale) })}
      closeLabel={t("common.close")}
      footer={
        single ? (
          <Link
            href={topupHref(locale, single.slug, p.code)}
            className="chamfer-btn inline-flex h-11 items-center gap-2 bg-volt px-5 font-semibold text-volt-ink"
            data-testid="promo-dialog-cta"
          >
            {t("home.promo.ctaOne", { game: single.name[lang] })}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        ) : null
      }
    >
      <div className="flex items-center gap-2">
        <span className="flex h-11 flex-1 items-center border border-dashed border-volt bg-volt-tint px-3.5 font-mono text-[18px] font-bold text-volt">
          {p.code}
        </span>
        <button
          type="button"
          onClick={copy}
          className="flex h-11 items-center gap-1.5 border border-steel px-3.5 text-[13px] font-semibold transition-colors hover:border-bone"
        >
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          {copied ? t("home.promo.copied") : t("home.promo.copy")}
        </button>
      </div>
      {p.stock ? (
        <div className="mt-3">
          <PromoStock promo={p} locale={locale} />
        </div>
      ) : null}

      <h3 className="mt-5 text-[14px] font-semibold">{t("home.promo.termsTitle")}</h3>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[14px] leading-[22px] text-fog">
        {terms.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ol>

      {!single && p.games.length > 0 ? (
        <>
          <h3 className="mt-5 text-[14px] font-semibold">{t("home.promo.chooseGame")}</h3>
          <ul className="mt-2 grid grid-cols-2 gap-2 max-[420px]:grid-cols-1">
            {p.games.map((g) => (
              <li key={g.slug}>
                <Link
                  href={topupHref(locale, g.slug, p.code)}
                  className={cx(
                    "flex items-center gap-2.5 border border-steel bg-graphite p-2 transition-colors hover:border-volt",
                  )}
                  data-testid={`promo-game-${g.slug}`}
                >
                  {g.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- media CMS
                    <img src={g.coverUrl} alt="" className="size-9 shrink-0 object-cover" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="grid size-9 shrink-0 place-items-center bg-steel text-[11px] font-bold"
                    >
                      {g.name[lang].slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{g.name[lang]}</span>
                    {g.publisher ? (
                      <span className="block truncate text-[12px] text-fog">{g.publisher}</span>
                    ) : null}
                  </span>
                  <ArrowRight size={15} className="shrink-0 text-fog" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Dialog>
  );
}
