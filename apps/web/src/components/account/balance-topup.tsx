"use client";

import { Check } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { TOPUP_MAX, TOPUP_MIN, TOPUP_PRESETS } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/format";

/** Nominal lain → bigint Rupiah, atau null bila kosong/tidak valid/di luar batas. */
function parseAmount(raw: string): bigint | null {
  const digits = raw.replace(/\D/g, "");
  if (digits === "" || digits.length > 12) return null;
  const value = BigInt(digits);
  return value >= TOPUP_MIN && value <= TOPUP_MAX ? value : null;
}

/** ACC-05 — pilih nominal isi saldo (pola ItemCard: chamfer + border volt saat terpilih). */
export function BalanceTopUp({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const toast = useToast();
  const [preset, setPreset] = useState<bigint | null>(TOPUP_PRESETS[1] ?? null);
  const [custom, setCustom] = useState("");
  const customAmount = parseAmount(custom);
  const amount = custom ? customAmount : preset;
  const hint = t("account.balance.otherHint", {
    min: formatMoney(TOPUP_MIN, locale),
    max: formatMoney(TOPUP_MAX, locale),
  });

  return (
    <div>
      <p className="mb-2 text-[13px] leading-5 font-medium">{t("account.balance.chooseAmount")}</p>
      <div
        role="radiogroup"
        aria-label={t("account.balance.chooseAmount")}
        className="grid grid-cols-2 gap-3 min-[721px]:grid-cols-4"
      >
        {TOPUP_PRESETS.map((value) => {
          const selected = !custom && preset === value;
          return (
            <button
              key={value.toString()}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                setPreset(value);
                setCustom("");
              }}
              className={cx("cf cf-sm text-left", selected && "is-selected")}
            >
              <span className="in flex h-14 items-center justify-between gap-2 px-3.5">
                <span className="t-h3 num">{formatMoney(value, locale)}</span>
                {selected ? (
                  <Check
                    size={16}
                    strokeWidth={2}
                    className="shrink-0 text-volt"
                    aria-hidden="true"
                  />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      <TextField
        label={t("account.balance.other")}
        inputMode="numeric"
        autoComplete="off"
        value={custom}
        onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 12))}
        hint={custom && customAmount === null ? undefined : hint}
        error={custom && customAmount === null ? hint : undefined}
        containerClassName="mt-4 max-w-[320px]"
      />
      <Button
        className="mt-5"
        disabled={amount === null}
        onClick={() => toast({ tone: "info", title: t("account.demoAction") })}
      >
        {amount === null
          ? t("account.balance.topUpTitle")
          : t("account.balance.submit", { amount: formatMoney(amount, locale) })}
      </Button>
    </div>
  );
}
