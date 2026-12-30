"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { FormPage, FormTab } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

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

/** Form SKU (edit) — FormPage dengan tab Utama & Harga. SKU baru memakai Wizard. */
export function SkuForm({
  locale,
  values,
  inactiveReason,
  options,
  action,
  backHref,
  pager,
  history,
  headerNote,
}: {
  locale: Locale;
  values: SkuValues;
  inactiveReason: string;
  options: SkuOptions;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
  headerNote?: ReactNode;
}) {
  const t = createTranslator(locale);
  const state = useSkuState(values);
  return (
    <FormPage
      locale={locale}
      title={`${values.nameId} · ${values.code}`}
      badge={
        <span className="flex items-center gap-2">
          <CodeLabel domain="active" code={values.active ? "yes" : "no"} locale={locale} />
          {inactiveReason ? (
            <CodeLabel domain="inactiveReason" code={inactiveReason} locale={locale} />
          ) : null}
        </span>
      }
      headerNote={
        <>
          {inactiveReason === "LOSS_GUARD" ? (
            <p className="border-l-2 border-peach bg-peach-tint px-3 py-2 text-[13px] text-peach">
              {t("cms.sku.lossGuard")}
            </p>
          ) : null}
          {headerNote}
        </>
      }
      backHref={backHref}
      pager={pager}
      action={action}
      isNew={false}
      history={history}
      tabs={[
        { id: "main", label: t("cms.sku.tabs.main") },
        { id: "pricing", label: t("cms.sku.tabs.pricing") },
      ]}
    >
      <FormTab id="main">
        <SkuItemSection values={values} options={options} state={state} />
        <SkuIconSection values={values} options={options} state={state} />
        <SkuStatusSection values={values} />
      </FormTab>
      <FormTab id="pricing">
        <SkuSupplierSection values={values} options={options} state={state} />
        <SkuPricingSection values={values} state={state} />
      </FormTab>
    </FormPage>
  );
}
