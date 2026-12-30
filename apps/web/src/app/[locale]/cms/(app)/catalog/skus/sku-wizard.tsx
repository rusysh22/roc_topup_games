"use client";

import type { Route } from "next";

import { CodeLabel } from "@/components/cms/code-label";
import { FormTab } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { Wizard } from "@/components/cms/wizard";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { fieldLabel, type FieldKey } from "@/i18n/fields";
import { formatMoney } from "@/lib/format";
import { markupPrice, TIERS } from "@/server/catalog/pricing";

import {
  SkuIconSection,
  SkuItemSection,
  SkuPricingSection,
  SkuStatusSection,
  SkuSupplierSection,
  useSkuState,
  type SkuOptions,
  type SkuValues,
} from "./sku-fields";

/** SKU baru — Wizard 4 langkah: Item → Modal → Harga → Ringkasan (09 §2.3). */
export function SkuWizard({
  locale,
  values,
  options,
  action,
  backHref,
}: {
  locale: Locale;
  values: SkuValues;
  options: SkuOptions;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
}) {
  const t = createTranslator(locale);
  const state = useSkuState(values);

  const summary = (fd: FormData) => {
    const get = (k: string) => (fd.get(k) as string | null) ?? "";
    const game = options.games.find((g) => g.value === get("gameId"))?.label ?? "—";
    const group = options.groups.find((g) => g.value === get("groupId"))?.label ?? "—";
    const digits = (s: string) => s.replace(/\D/g, "");
    const cost = digits(get("costPrice")) ? BigInt(digits(get("costPrice"))) : null;
    const priceFor = (i: number) => {
      if (state.mode === "MANUAL") {
        const p = digits(get(`tiers.${i}.price`));
        return p ? BigInt(p) : null;
      }
      const pct = Number(get(`tiers.${i}.markupPct`).replace(",", ".") || "0");
      const flat = digits(get(`tiers.${i}.markupFlat`));
      return cost !== null && Number.isFinite(pct)
        ? markupPrice(cost, Math.round(pct * 100), flat ? BigInt(flat) : 0n, state.roundTo)
        : null;
    };
    const rows: [FieldKey, string][] = [
      ["sku.gameId", game],
      ["sku.groupId", group],
      ["sku.name", get("nameId") || "—"],
      ["sku.code", get("code") || "—"],
      ["sku.costPrice", cost !== null ? formatMoney(cost, locale) : "—"],
    ];
    return (
      <dl className="grid grid-cols-[200px_1fr] gap-x-6 gap-y-2 text-[14px] max-[600px]:grid-cols-1">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-fog">{fieldLabel(k, locale)}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
        {TIERS.map((tier, i) => {
          const p = priceFor(i);
          return (
            <div key={tier} className="contents">
              <dt>
                <CodeLabel domain="priceTier" code={tier} locale={locale} />
              </dt>
              <dd className="font-bold">{p !== null ? formatMoney(p, locale) : "—"}</dd>
            </div>
          );
        })}
      </dl>
    );
  };

  return (
    <Wizard
      locale={locale}
      title={t("cms.sku.wizardTitle")}
      backHref={backHref}
      action={action}
      summary={summary}
      steps={[
        { id: "item", label: t("cms.sku.steps.item") },
        { id: "supplier", label: t("cms.sku.steps.supplier") },
        { id: "pricing", label: t("cms.sku.steps.pricing") },
        { id: "summary", label: t("cms.sku.steps.summary") },
      ]}
    >
      <FormTab id="item">
        <SkuItemSection values={values} options={options} state={state} />
        <SkuIconSection values={values} options={options} state={state} />
        <SkuStatusSection values={values} />
      </FormTab>
      <FormTab id="supplier">
        <SkuSupplierSection values={values} options={options} state={state} />
      </FormTab>
      <FormTab id="pricing">
        <SkuPricingSection values={values} state={state} />
      </FormTab>
    </Wizard>
  );
}
