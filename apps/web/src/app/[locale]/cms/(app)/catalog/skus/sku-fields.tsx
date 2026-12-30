"use client";

import { useState } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import {
  BilingualInput,
  groupDigits,
  MoneyBox,
  NumberInput,
  MoneyInput,
  SelectInput,
  TextInput,
  Toggle,
} from "@/components/cms/fields";
import { IconImageFields } from "@/components/cms/icon-fields";
import { errorText, FormSection, useFormCtx } from "@/components/cms/form-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/format";
import { itemThemeFor } from "@/lib/item-theme";
import { markupPrice, ROUND_OPTIONS, TIERS, type Tier } from "@/server/catalog/pricing";

import type { SkuOptions, SkuValues } from "./sku-values";

export type { SkuOptions, SkuValues, TierValues } from "./sku-values";

/** Basis poin → teks persen (750 → "7.5" / "7,5"). */
function bpToPct(bp: number, locale: Locale): string {
  const s = (bp / 100).toString();
  return locale === "id" ? s.replace(".", ",") : s;
}
function pctToBp(text: string): number | null {
  const n = Number(text.replace(",", ".").trim() || "0");
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

/** State harga bersama (dipakai FormPage edit & Wizard baru). */
export function useSkuState(values: SkuValues) {
  const [gameId, setGameId] = useState(values.gameId);
  const [groupId, setGroupId] = useState(values.groupId ?? "");
  const [mode, setMode] = useState(values.pricingMode);
  const [roundTo, setRoundTo] = useState(values.roundTo);
  const [cost, setCost] = useState<bigint | null>(values.costPrice);
  return {
    gameId,
    setGameId,
    groupId,
    setGroupId,
    mode,
    setMode,
    roundTo,
    setRoundTo,
    cost,
    setCost,
  };
}
export type SkuState = ReturnType<typeof useSkuState>;

export function SkuItemSection({
  values,
  options,
  state,
}: {
  values: SkuValues;
  options: SkuOptions;
  state: SkuState;
}) {
  const { locale } = useFormCtx();
  const t = createTranslator(locale);
  const groups = options.groups.filter((g) => g.gameId === state.gameId);
  return (
    <FormSection title={t("cms.sku.sections.item")} intro={t("cms.sku.sections.itemIntro")}>
      <SelectInput
        field="sku.gameId"
        name="gameId"
        options={options.games}
        value={state.gameId}
        defaultValue={values.gameId}
        onValueChange={(v) => {
          state.setGameId(v);
          if (!options.groups.some((g) => g.value === state.groupId && g.gameId === v))
            state.setGroupId("");
        }}
        required
      />
      <SelectInput
        field="sku.groupId"
        name="groupId"
        options={groups}
        value={state.groupId}
        defaultValue={values.groupId}
        onValueChange={state.setGroupId}
        allowEmpty
      />
      <BilingualInput
        field="sku.name"
        names={["nameId", "nameEn"]}
        values={[values.nameId, values.nameEn]}
        required
        maxLength={80}
      />
      <TextInput
        field="sku.code"
        name="code"
        defaultValue={values.code}
        required
        mono
        maxLength={40}
      />
      <NumberInput field="sku.baseQty" name="baseQty" defaultValue={values.baseQty} />
      <NumberInput field="sku.bonusQty" name="bonusQty" defaultValue={values.bonusQty} />
    </FormSection>
  );
}

/** Gambar khusus satu nominal; tanpa unggahan kartu memakai gambar grup / gambar otomatis. */
export function SkuIconSection({
  values,
  options,
  state,
}: {
  values: SkuValues;
  options: SkuOptions;
  state: SkuState;
}) {
  const { locale } = useFormCtx();
  const t = createTranslator(locale);
  const group = options.groups.find((g) => g.value === state.groupId);
  const game = options.games.find((g) => g.value === state.gameId);
  const qty = values.baseQty + values.bonusQty;
  return (
    <FormSection title={t("cms.sku.sections.image")} intro={t("cms.sku.sections.imageIntro")}>
      <IconImageFields
        field="sku.image"
        currentUrl={values.iconImageUrl}
        fallback={{
          ...(group?.icon ?? { preset: "diamond" }),
          theme: itemThemeFor(`${values.nameId} ${values.nameEn}`, game?.label ?? "", qty),
        }}
        qty={qty || undefined}
        removeLabel={t("cms.sku.removeImage")}
      />
    </FormSection>
  );
}

export function SkuStatusSection({ values }: { values: SkuValues }) {
  const { locale } = useFormCtx();
  const t = createTranslator(locale);
  return (
    <FormSection title={t("cms.sku.sections.status")} intro={t("cms.sku.sections.statusIntro")}>
      <SelectInput
        field="sku.deliveryType"
        name="deliveryType"
        options={codeOptions("deliveryType", locale)}
        defaultValue={values.deliveryType}
        required
      />
      <TextInput
        field="sku.sortOrder"
        name="sortOrder"
        type="number"
        inputMode="numeric"
        defaultValue={values.sortOrder}
      />
      <NumberInput field="sku.weeklyLimit" name="weeklyLimit" defaultValue={values.weeklyLimit} />
      <Toggle field="sku.active" name="active" defaultChecked={values.active} />
      <Toggle field="sku.bestSeller" name="bestSeller" defaultChecked={values.bestSeller} />
      <BilingualInput
        field="sku.tag"
        names={["tagId", "tagEn"]}
        values={[values.tagId, values.tagEn]}
        maxLength={20}
      />
    </FormSection>
  );
}

export function SkuSupplierSection({
  values,
  options,
  state,
}: {
  values: SkuValues;
  options: SkuOptions;
  state: SkuState;
}) {
  const { locale } = useFormCtx();
  const t = createTranslator(locale);
  return (
    <FormSection title={t("cms.sku.sections.supplier")} intro={t("cms.sku.sections.supplierIntro")}>
      {options.suppliers.length === 0 ? (
        <p className="col-span-full text-[13px] text-peach">{t("cms.sku.noSupplier")}</p>
      ) : null}
      <SelectInput
        field="sku.supplierId"
        name="supplierId"
        options={options.suppliers}
        defaultValue={values.supplierId}
        allowEmpty
      />
      <TextInput
        field="sku.supplierCode"
        name="supplierCode"
        defaultValue={values.supplierCode}
        mono
        maxLength={60}
      />
      <MoneyInput
        field="sku.costPrice"
        name="costPrice"
        defaultValue={values.costPrice}
        onAmountChange={state.setCost}
      />
    </FormSection>
  );
}

/**
 * Harga per tier (D-015). Mode Manual: isi harga. Mode Markup: persen + nominal per tier,
 * hasil dihitung langsung di sini sebagai pratinjau — server menghitung ulang saat simpan.
 * Margin & peringatan guard rugi tampil per baris.
 */
export function SkuPricingSection({ values, state }: { values: SkuValues; state: SkuState }) {
  const { locale, errors, editing } = useFormCtx();
  const t = createTranslator(locale);
  const sep = locale === "id" ? "." : ",";
  const [manual, setManual] = useState<Record<Tier, bigint | null>>(
    () =>
      Object.fromEntries(values.tiers.map((r) => [r.tier, r.price])) as Record<Tier, bigint | null>,
  );
  const [pct, setPct] = useState<Record<Tier, string>>(
    () =>
      Object.fromEntries(values.tiers.map((r) => [r.tier, bpToPct(r.markupBp, locale)])) as Record<
        Tier,
        string
      >,
  );
  const [flat, setFlat] = useState<Record<Tier, bigint | null>>(
    () =>
      Object.fromEntries(values.tiers.map((r) => [r.tier, r.markupFlat])) as Record<
        Tier,
        bigint | null
      >,
  );

  const result = (tier: Tier): bigint | null => {
    if (state.mode === "MANUAL") return manual[tier];
    const bp = pctToBp(pct[tier]);
    if (state.cost === null || bp === null) return null;
    return markupPrice(state.cost, bp, flat[tier] ?? 0n, state.roundTo);
  };

  return (
    <FormSection title={t("cms.sku.sections.pricing")} intro={t("cms.sku.sections.pricingIntro")}>
      <SelectInput
        field="sku.pricingMode"
        name="pricingMode"
        options={codeOptions("pricingMode", locale)}
        value={state.mode}
        defaultValue={values.pricingMode}
        onValueChange={(v) => state.setMode(v as "MANUAL" | "MARKUP")}
        required
      />
      <SelectInput
        field="sku.roundTo"
        name="roundTo"
        options={ROUND_OPTIONS.map((n) => ({
          value: String(n),
          label: formatMoney(BigInt(n), locale),
        }))}
        value={String(state.roundTo)}
        defaultValue={String(values.roundTo)}
        onValueChange={(v) => state.setRoundTo(Number(v))}
        required
      />
      <div className="col-span-full">
        {state.mode === "MARKUP" ? (
          <p className="mb-2 text-[13px] text-fog">{t("cms.sku.computed")}</p>
        ) : null}
        <div className="overflow-x-auto border border-steel">
          <table className="w-full border-collapse text-[14px]">
            <thead className="bg-carbon">
              <tr className="border-b border-steel text-left">
                <th scope="col" className="t-micro px-3 py-2 text-fog">
                  {t("cms.sku.tier")}
                </th>
                <th
                  scope="col"
                  className={cx("t-micro px-3 py-2 text-fog", state.mode !== "MANUAL" && "hidden")}
                >
                  {t("cms.sku.price")}
                </th>
                <th
                  scope="col"
                  className={cx("t-micro px-3 py-2 text-fog", state.mode !== "MARKUP" && "hidden")}
                >
                  {t("cms.sku.markupBp")}
                </th>
                <th
                  scope="col"
                  className={cx("t-micro px-3 py-2 text-fog", state.mode !== "MARKUP" && "hidden")}
                >
                  {t("cms.sku.markupFlat")}
                </th>
                <th scope="col" className="t-micro px-3 py-2 text-right text-fog">
                  {t("cms.sku.result")}
                </th>
                <th scope="col" className="t-micro px-3 py-2 text-right text-fog">
                  {t("cms.sku.margin")}
                </th>
              </tr>
            </thead>
            <tbody>
              {TIERS.map((tier, i) => {
                const price = result(tier);
                const margin = price !== null && state.cost !== null ? price - state.cost : null;
                const err =
                  errors[`tiers.${i}.price`] ??
                  errors[`tiers.${i}.markupBp`] ??
                  errors[`tiers.${i}.markupFlat`];
                const loss = margin !== null && margin < 0n;
                return (
                  <tr key={tier} className="border-b border-steel align-top">
                    <th scope="row" className="px-3 py-2.5 text-left">
                      <CodeLabel domain="priceTier" code={tier} locale={locale} />
                    </th>
                    <td className={cx("px-2 py-1.5", state.mode !== "MANUAL" && "hidden")}>
                      <MoneyBox
                        name={`tiers.${i}.price`}
                        sep={sep}
                        label={`${t("cms.sku.price")} ${tier}`}
                        defaultValue={values.tiers[i]?.price}
                        invalid={Boolean(errors[`tiers.${i}.price`])}
                        onAmountChange={(v) => setManual((m) => ({ ...m, [tier]: v }))}
                      />
                    </td>
                    <td className={cx("px-2 py-1.5", state.mode !== "MARKUP" && "hidden")}>
                      <div className="flex h-11 w-28 items-center rounded-xs border border-steel bg-graphite focus-within:border-bone has-[:disabled]:border-transparent has-[:disabled]:bg-transparent">
                        <input
                          name={`tiers.${i}.markupPct`}
                          inputMode="decimal"
                          aria-label={`${t("cms.sku.markupBp")} ${tier}`}
                          aria-invalid={errors[`tiers.${i}.markupBp`] ? true : undefined}
                          value={pct[tier]}
                          disabled={!editing}
                          onChange={(e) =>
                            setPct((p) => ({
                              ...p,
                              [tier]: e.target.value.replace(/[^\d.,]/g, ""),
                            }))
                          }
                          className="h-full w-full min-w-0 bg-transparent px-2 text-right outline-none"
                        />
                        <span className="pr-2 text-fog" aria-hidden="true">
                          %
                        </span>
                      </div>
                    </td>
                    <td className={cx("px-2 py-1.5", state.mode !== "MARKUP" && "hidden")}>
                      <MoneyBox
                        name={`tiers.${i}.markupFlat`}
                        sep={sep}
                        label={`${t("cms.sku.markupFlat")} ${tier}`}
                        defaultValue={values.tiers[i]?.markupFlat}
                        onAmountChange={(v) => setFlat((f) => ({ ...f, [tier]: v }))}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold whitespace-nowrap">
                      {price !== null ? formatMoney(price, locale) : "—"}
                      {err ? (
                        <p className="mt-1 text-left text-[12px] font-normal text-peach">
                          {errorText(locale, err)}
                        </p>
                      ) : null}
                    </td>
                    <td
                      className={cx(
                        "px-3 py-2.5 text-right whitespace-nowrap",
                        loss ? "text-peach" : "text-fog",
                      )}
                    >
                      {margin !== null
                        ? `${margin < 0n ? "−" : ""}${groupDigits((margin < 0n ? -margin : margin).toString(), sep)}`
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-4">
          <Toggle
            field="sku.allowBelowCost"
            name="allowBelowCost"
            defaultChecked={values.allowBelowCost}
          />
        </div>
        {errors.costPrice === "noCost" ? (
          <p className="mt-2 text-[13px] text-peach">{errorText(locale, "noCost")}</p>
        ) : null}
      </div>
    </FormSection>
  );
}
