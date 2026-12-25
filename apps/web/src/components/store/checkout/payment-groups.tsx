"use client";

import { ChevronDown } from "lucide-react";

import { createTranslator, type Locale } from "@/i18n";
import {
  feeRuleText,
  PAYMENT_GROUPS,
  type MethodQuote,
  type PaymentGroup,
  type PayMethod,
} from "@/lib/checkout/totals";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/format";
import { contentLocale } from "@/i18n/config";
import { logoText, PayLogo } from "@/components/store/pay-logo";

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
        <p className="mb-3 text-[13px] leading-5 text-fog">{t("checkout.payment.pickItemFirst")}</p>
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
                {group === "BALANCE" && walletInfo
                  ? formatMoney(walletInfo.balance, locale)
                  : list.map((m) => logoText(m.name[contentLocale(locale)])).join(" · ")}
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
  locale,
  onSelect,
}: {
  method: PayMethod;
  quote: MethodQuote | undefined;
  cheapest: boolean;
  selected: boolean;
  walletInfo?: { balance: bigint; verified: boolean } | null;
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
        "flex h-16 w-full items-center gap-3.5 border-t border-steel px-4 text-left transition-colors duration-[140ms]",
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
      <span className="min-w-0 truncate font-medium">{method.name[contentLocale(locale)]}</span>
      <span className="num ml-auto flex-none text-right font-semibold">
        {blocked ? (
          <span className="text-[13px] leading-5 font-normal text-peach">
            {t(blocked.kind === "min" ? "checkout.payment.min" : "checkout.payment.max", {
              amount: formatMoney(blocked.amount, locale),
            })}
          </span>
        ) : walletShort && walletInfo ? (
          <span className="text-[13px] leading-5 font-normal text-peach">
            {!walletInfo.verified
              ? t("checkout.payment.verifyFirst")
              : t("checkout.payment.insufficientBalance")}
          </span>
        ) : quote ? (
          <>
            {formatMoney(quote.total, locale)}
            <span className={cx("t-micro block", cheapest ? "text-volt" : "text-fog")}>
              {(() => {
                // Biaya nominal + aturan (mis. "Biaya Rp 165 · 0,7%") agar persentase terlihat.
                const rule = feeRuleText(method, locale);
                const fee =
                  quote.fee > 0n
                    ? t("checkout.payment.fee", { amount: formatMoney(quote.fee, locale) }) +
                      (rule && rule !== formatMoney(quote.fee, locale) ? ` · ${rule}` : "")
                    : t("checkout.payment.noFee");
                return cheapest ? `${t("checkout.payment.cheapest")} · ${fee}` : fee;
              })()}
            </span>
          </>
        ) : (
          <span className="t-micro block font-normal text-fog">
            {(() => {
              const rule = feeRuleText(method, locale);
              return rule
                ? t("checkout.payment.fee", { amount: rule })
                : t("checkout.payment.noFee");
            })()}
          </span>
        )}
      </span>
    </button>
  );
}
