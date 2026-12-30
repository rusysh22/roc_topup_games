"use client";

import { Check, Gem, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MetaRow } from "@/components/ui/meta";
import { RollingNumber } from "@/components/ui/rolling-number";
import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/format";
import type { ProductDetail } from "@/server/catalog/product";

import { GameCover } from "../game-card";
import { contentLocale } from "@/i18n/config";

/**
 * Isi ringkasan pesanan (02 CHK-17/18), mockup `.sum`. Dipakai panel sticky desktop dan sheet
 * mobile. Total bergulir (C8), baris berubah berkedip volt-tint (C9 `row-flash`), daftar langkah
 * belum lengkap (klik → gulir ke langkah, kedip C13). Tombol tampil nonaktif (aria-disabled)
 * sampai siap (+ sapuan C12); klik saat belum siap memicu C13 lewat `onBuy` di induk.
 * Diskon promo & potongan/perolehan poin belum ada (Batch 07/08) → barisnya tidak dirender.
 */

export type MissingStep = { id: string; label: string };

export function OrderSummary({
  product,
  itemLabel,
  accountLabel,
  accountNick = null,
  methodName,
  subtotal,
  promoDiscount = 0n,
  pointsDiscount = 0n,
  fee,
  total,
  originalTotal = null,
  missing,
  blinkMissing,
  ready,
  locale,
  onMissing,
  onBuy,
  headingId,
}: {
  product: ProductDetail;
  itemLabel: string | null;
  accountLabel: string | null;
  /** Nickname hasil cek ID — tampil tebal, ID di sebelahnya dipisah garis tipis. */
  accountNick?: string | null;
  methodName: string | null;
  subtotal: bigint | null;
  promoDiscount?: bigint;
  pointsDiscount?: bigint;
  fee: bigint | null;
  total: bigint;
  /** Total sebelum potongan (R12) — ditampilkan dicoret di atas total bila ada potongan. */
  originalTotal?: bigint | null;
  missing: MissingStep[];
  blinkMissing: number;
  ready: boolean;
  locale: Locale;
  onMissing: (id: string) => void;
  onBuy: () => void;
  headingId?: string;
}) {
  const t = createTranslator(locale);
  return (
    <div>
      <h2 id={headingId} className="t-micro mb-4 text-fog">
        {t("checkout.summary.title")}
      </h2>
      <div className="flex gap-3 border-b border-dashed border-steel pb-4">
        {/* Sampul 44px terlalu kecil untuk tag region: tag disembunyikan. */}
        <GameCover
          product={{ ...product, region: undefined }}
          zoomOnHover={false}
          className="w-11 flex-none [&_div.text-outline]:text-[14px]"
        />
        <div className="min-w-0">
          <b className="block font-semibold">{product.name[contentLocale(locale)]}</b>
          <div
            className="flex min-w-0 items-center gap-1.5 text-[13px] leading-5 text-fog"
            data-testid="sum-item"
          >
            <Gem size={13} strokeWidth={2} className="shrink-0 text-volt" aria-hidden="true" />
            <span className={cx("truncate", itemLabel && "font-medium text-bone")}>
              {itemLabel ?? t("checkout.summary.noItem")}
            </span>
          </div>
          <div
            className="flex min-w-0 items-center gap-1.5 text-[13px] leading-5 text-fog"
            data-testid="sum-account"
          >
            <UserRound
              size={13}
              strokeWidth={2}
              className="shrink-0 text-volt"
              aria-hidden="true"
            />
            {accountNick ? (
              <MetaRow gap="sm" className="min-w-0 flex-nowrap">
                <span className="truncate font-medium text-bone">{accountNick}</span>
                <span className="truncate">{accountLabel}</span>
              </MetaRow>
            ) : (
              <span className="truncate">{accountLabel ?? t("checkout.summary.noAccount")}</span>
            )}
          </div>
        </div>
      </div>

      <div className="pt-2.5">
        <div
          key={`s${subtotal ?? ""}`}
          className={cx(
            "flex justify-between gap-3 py-[5px] text-[14px]",
            subtotal !== null && "animate-[row-flash_800ms_var(--ease-out)]",
          )}
        >
          <span className="text-fog">{t("checkout.summary.subtotal")}</span>
          <b className="num font-medium">
            {subtotal !== null ? formatMoney(subtotal, locale) : "–"}
          </b>
        </div>
        {promoDiscount > 0n ? (
          <div
            key={`pr${promoDiscount}`}
            className="flex animate-[row-flash_800ms_var(--ease-out)] justify-between gap-3 py-[5px] text-[14px]"
          >
            <span className="text-fog">{t("checkout.summary.promoDiscount")}</span>
            <b className="num font-medium text-peach" data-testid="sum-promo-discount">
              −{formatMoney(promoDiscount, locale)}
            </b>
          </div>
        ) : null}
        {pointsDiscount > 0n ? (
          <div className="flex justify-between gap-3 py-[5px] text-[14px]">
            <span className="text-fog">{t("checkout.summary.pointsDiscount")}</span>
            <b className="num font-medium text-peach">−{formatMoney(pointsDiscount, locale)}</b>
          </div>
        ) : null}
        <div
          key={`f${fee ?? ""}${methodName ?? ""}`}
          className={cx(
            "flex justify-between gap-3 py-[5px] text-[14px]",
            fee !== null && "animate-[row-flash_800ms_var(--ease-out)]",
          )}
        >
          <span className="min-w-0 truncate text-fog">
            {methodName
              ? t("checkout.summary.feeWith", { method: methodName })
              : t("checkout.summary.fee")}
          </span>
          <b className="num font-medium">{fee !== null ? formatMoney(fee, locale) : "–"}</b>
        </div>
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-3 border-t border-dashed border-steel pt-3.5 pb-1.5">
        <span className="flex flex-col gap-1 text-fog">
          {t("checkout.summary.total")}
          {originalTotal !== null && originalTotal > total ? (
            <span
              data-testid="sum-savings"
              className="w-fit border border-success/50 bg-success-tint px-1.5 py-0.5 text-[11px] leading-4 font-semibold text-success"
            >
              {t("checkout.summary.youSave", {
                amount: formatMoney(originalTotal - total, locale),
              })}
            </span>
          ) : null}
        </span>
        <span className="flex flex-col items-end">
          {/* Feedback R12: harga asli kecil dicoret, harga setelah potongan disorot. */}
          {originalTotal !== null && originalTotal > total ? (
            <s
              className="num text-[13px] leading-4 text-fog decoration-peach/80"
              data-testid="sum-original"
            >
              <span className="sr-only">{t("checkout.summary.originalPrice")} </span>
              {formatMoney(originalTotal, locale)}
            </s>
          ) : null}
          <b
            className={cx(
              "text-[26px] leading-8 font-bold tracking-[-0.01em]",
              originalTotal !== null && originalTotal > total && "text-success",
            )}
            data-testid="sum-total"
          >
            <RollingNumber value={total} locale={locale} format="money" />
          </b>
        </span>
      </div>

      {missing.length > 0 ? (
        <p className="mt-3.5 mb-3 text-[13px] leading-5 text-fog">
          {t("checkout.summary.missing")}{" "}
          {missing.map((m) => (
            <button
              key={`${m.id}-${blinkMissing}`}
              type="button"
              onClick={() => onMissing(m.id)}
              className={cx(
                "mr-2 border-b border-current text-peach",
                blinkMissing > 0 && "animate-[blink_220ms_2]",
              )}
            >
              {m.label}
            </button>
          ))}
        </p>
      ) : (
        <p
          role="status"
          data-testid="sum-ready"
          className="mt-3.5 mb-3 flex items-center gap-2 text-[13px] leading-5 font-medium text-success"
        >
          <span className="grid size-5 flex-none place-items-center bg-success text-void">
            <Check size={13} strokeWidth={3} aria-hidden="true" />
          </span>
          {t("checkout.summary.readyNote")}
        </p>
      )}

      {/* Tetap bisa diklik saat belum lengkap: klik memicu C13 (kedip + gulir), bukan diam. */}
      <div className={ready ? "buy-cue" : undefined}>
        <Button
          size="lg"
          block
          ready={ready}
          aria-disabled={!ready || undefined}
          onClick={onBuy}
          data-testid="buy"
        >
          {t("checkout.summary.buy")}
        </Button>
      </div>
    </div>
  );
}
