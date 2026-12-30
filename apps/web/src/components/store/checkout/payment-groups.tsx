"use client";

import { ChevronDown, Coins, Info } from "lucide-react";

import { createTranslator, type Locale } from "@/i18n";
import {
  feeRuleText,
  PAYMENT_GROUPS,
  type MethodQuote,
  type PaymentGroup,
  type PayMethod,
} from "@/lib/checkout/totals";
import { cx } from "@/lib/cx";
import { formatInteger, formatMoney } from "@/lib/format";
import { contentLocale } from "@/i18n/config";
import { logoText, PayLogo } from "@/components/store/pay-logo";
import { MetaRow, PriceChip } from "@/components/ui/meta";

/**
 * Langkah 3 — metode pembayaran (02 CHK-11…13), mockup `.pg` / `.po`. Grup akordeon
 * (grid-rows 0fr→1fr, C10), opsi 64px: radio persegi (C11), kotak logo, nama, TOTAL AKHIR di
 * kanan + biaya/“Termurah” (teks micro hijau, bukan badge). Di luar batas min/maks → nonaktif
 * dengan alasan. Grup "Saldo Maple" menyusul Batch 07.
 */

export { logoText };

export function PaymentGroups({
  methods,
  quotes,
  cheapest,
  selected,
  openGroups,
  hasItem,
  walletInfo,
  savings = 0n,
  earnPoints = 0,
  signedIn = false,
  locale,
  onToggleGroup,
  onSelect,
}: {
  methods: PayMethod[];
  quotes: Record<string, MethodQuote>;
  cheapest: string | null;
  selected: string | null;
  openGroups: ReadonlySet<PaymentGroup>;
  hasItem: boolean;
  walletInfo?: { balance: bigint; verified: boolean } | null;
  /** Total potongan (diskon SKU + promo + poin) → harga coret di tiap metode. */
  savings?: bigint;
  /** Poin yang didapat dari pesanan ini. Hanya akun yang masuk yang menerimanya. */
  earnPoints?: number;
  signedIn?: boolean;
  locale: Locale;
  onToggleGroup: (group: PaymentGroup) => void;
  onSelect: (code: string) => void;
}) {
  const t = createTranslator(locale);
  if (methods.length === 0)
    return <p className="text-[14px] text-fog">{t("checkout.payment.empty")}</p>;

  return (
    <div>
      {!hasItem ? (
        <p className="mb-3 flex items-center gap-1.5 text-[13px] leading-5 text-fog">
          <Info size={14} strokeWidth={2} className="text-volt" aria-hidden="true" />
          {t("checkout.payment.pickItemFirst")}
        </p>
      ) : null}
      {hasItem && !signedIn && earnPoints > 0 ? (
        <p
          data-testid="cashback-guest"
          className="mb-3 flex items-center gap-1.5 text-[13px] leading-5 text-fog"
        >
          <Coins size={14} strokeWidth={2} className="shrink-0 text-gold" aria-hidden="true" />
          {t("checkout.payment.cashbackGuest", { points: formatInteger(earnPoints, locale) })}
        </p>
      ) : null}
      {PAYMENT_GROUPS.map((group) => {
        if (group === "BALANCE" && !walletInfo) return null;
        const list = methods.filter((m) => m.group === group);
        if (list.length === 0) return null;
        const open = openGroups.has(group);
        const bodyId = `pay-${group}`;
        return (
          <div key={group} className="mb-2 border border-steel bg-carbon">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={bodyId}
              onClick={() => onToggleGroup(group)}
              className="flex h-[52px] w-full items-center gap-3 px-4 text-left font-semibold"
            >
              {t(`checkout.payment.groups.${group}`)}
              <span
                aria-hidden="true"
                className="ml-auto truncate text-[11px] font-semibold text-fog max-[600px]:hidden"
              >
                {group === "BALANCE" && walletInfo ? (
                  formatMoney(walletInfo.balance, locale)
                ) : (
                  <MetaRow gap="sm" className="flex-nowrap justify-end">
                    {list.map((m) => (
                      <span key={m.code}>{logoText(m.name[contentLocale(locale)])}</span>
                    ))}
                  </MetaRow>
                )}
              </span>
              <ChevronDown
                size={18}
                strokeWidth={1.5}
                aria-hidden="true"
                className={cx(
                  "flex-none text-fog transition-transform duration-[220ms] max-[600px]:ml-auto",
                  open && "rotate-180",
                )}
              />
            </button>
            <div
              id={bodyId}
              className={cx(
                "grid transition-[grid-template-rows] duration-[220ms] ease-out",
                open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div className="overflow-hidden" inert={!open}>
                {list.map((m) => (
                  <PayOption
                    key={m.code}
                    method={m}
                    quote={quotes[m.code]}
                    cheapest={cheapest === m.code}
                    selected={selected === m.code}
                    walletInfo={group === "BALANCE" ? walletInfo : undefined}
                    savings={savings}
                    earnPoints={signedIn ? earnPoints : 0}
                    locale={locale}
                    onSelect={() => onSelect(m.code)}
                  />
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PayOption({
  method,
  quote,
  cheapest,
  selected,
  walletInfo,
  savings,
  earnPoints,
  locale,
  onSelect,
}: {
  method: PayMethod;
  quote: MethodQuote | undefined;
  cheapest: boolean;
  selected: boolean;
  walletInfo?: { balance: bigint; verified: boolean } | null;
  savings: bigint;
  earnPoints: number;
  locale: Locale;
  onSelect: () => void;
}) {
  const t = createTranslator(locale);
  const blocked = quote?.blocked ?? null;
  const walletShort =
    method.group === "BALANCE" &&
    walletInfo &&
    (!walletInfo.verified || (quote && walletInfo.balance < quote.total));
  const disabled = Boolean(blocked || walletShort);
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      data-method={method.code}
      onClick={onSelect}
      className={cx(
        "flex min-h-16 w-full items-center gap-3.5 border-t border-steel px-4 py-2.5 text-left transition-colors duration-[140ms]",
        "enabled:hover:bg-graphite disabled:cursor-not-allowed disabled:opacity-45 max-[600px]:gap-2.5 max-[600px]:px-3",
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "grid size-[18px] flex-none place-items-center border-[1.5px] transition-colors duration-[140ms]",
          selected ? "border-volt" : "border-fog",
        )}
      >
        <span
          className={cx(
            "size-2 bg-volt transition-transform duration-[140ms]",
            selected ? "scale-100" : "scale-0",
          )}
        />
      </span>
      <PayLogo
        name={method.name[contentLocale(locale)]}
        logoUrl={method.logoUrl}
        className={cx(!method.logoUrl && selected && "border-bone")}
      />
      {/* R12 rev: nama + label (Termurah, biaya, %) di kolom kiri dan boleh turun baris; total
          sendiri di kanan — tidak ada lagi nama yang terpotong "Q…" atau label yang menumpuk. */}
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-5 [overflow-wrap:anywhere]">
          {method.name[contentLocale(locale)]}
        </span>
        {quote && !blocked && !walletShort ? (
          <span className="mt-1 flex flex-wrap items-center gap-1">
            {cheapest ? (
              <PriceChip size="xs" tone="success">
                {t("checkout.payment.cheapest")}
              </PriceChip>
            ) : null}
            {(() => {
              // Biaya nominal + aturan (mis. "Biaya Rp 165" + chip "0,7%") agar persentase terlihat.
              const rule = feeRuleText(method, locale);
              if (quote.fee <= 0n)
                return <span className="t-micro text-fog">{t("checkout.payment.noFee")}</span>;
              return (
                <span className="inline-flex flex-wrap items-center gap-1">
                  <span className="t-micro whitespace-nowrap text-fog">
                    {t("checkout.payment.fee", { amount: formatMoney(quote.fee, locale) })}
                  </span>
                  {rule && rule !== formatMoney(quote.fee, locale) ? (
                    <PriceChip size="xs" tone="neutral">
                      {rule}
                    </PriceChip>
                  ) : null}
                </span>
              );
            })()}
          </span>
        ) : !quote ? (
          <span className="t-micro mt-1 block font-normal text-fog">
            {(() => {
              const rule = feeRuleText(method, locale);
              return rule
                ? t("checkout.payment.fee", { amount: rule })
                : t("checkout.payment.noFee");
            })()}
          </span>
        ) : null}
      </span>
      {blocked ? (
        <span className="max-w-[45%] flex-none text-right text-[13px] leading-5 text-peach">
          {t(blocked.kind === "min" ? "checkout.payment.min" : "checkout.payment.max", {
            amount: formatMoney(blocked.amount, locale),
          })}
        </span>
      ) : walletShort && walletInfo ? (
        <span className="max-w-[45%] flex-none text-right text-[13px] leading-5 text-peach">
          {!walletInfo.verified
            ? t("checkout.payment.verifyFirst")
            : t("checkout.payment.insufficientBalance")}
        </span>
      ) : quote ? (
        <span className="num flex flex-none flex-col items-end text-right whitespace-nowrap">
          <span className="leading-5 font-semibold">{formatMoney(quote.total, locale)}</span>
          {savings > 0n ? (
            <s className="text-[12px] leading-4 text-fog">
              {formatMoney(quote.total + savings, locale)}
            </s>
          ) : null}
          {earnPoints > 0 ? (
            <span
              data-testid="cashback"
              className="mt-0.5 inline-flex items-center gap-1 text-[12px] leading-4 font-medium text-gold"
            >
              <Coins size={12} strokeWidth={2} aria-hidden="true" />
              {t("checkout.payment.cashback", { points: formatInteger(earnPoints, locale) })}
            </span>
          ) : null}
        </span>
      ) : null}
    </button>
  );
}
