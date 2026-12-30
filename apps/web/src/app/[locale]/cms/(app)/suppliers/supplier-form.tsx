"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { MoneyInput, SelectInput, TextInput, Toggle } from "@/components/cms/fields";
import { FormPage, FormSection, FormTab } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

export type SupplierValues = {
  code: string;
  name: string;
  adapter: string;
  secretRef: string;
  balance: bigint;
  lowBalanceThreshold: bigint;
  active: boolean;
};

const ADAPTERS = [
  { value: "LAPAKGAMING", label: "Lapakgaming" },
  { value: "JOSJIS", label: "JosJis Topup" },
  { value: "SANDBOX_FAKE", label: "SANDBOX_FAKE (Dev)" },
];

export function SupplierForm({
  locale,
  values,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: SupplierValues | null;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: SupplierValues = values ?? {
    code: "",
    name: "",
    adapter: "SANDBOX_FAKE",
    secretRef: "",
    balance: 5_000_000n,
    lowBalanceThreshold: 500_000n,
    active: true,
  };

  return (
    <FormPage
      locale={locale}
      title={values ? values.name : t("cms.suppliers.newTitle")}
      badge={
        values ? <CodeLabel domain="active" code={v.active ? "yes" : "no"} locale={locale} /> : null
      }
      isNew={!values}
      backHref={backHref}
      action={action}
      pager={pager}
      history={history}
      tabs={[{ id: "general", label: t("cms.suppliers.tabs.general") }]}
    >
      <FormTab id="general">
        <FormSection title={t("cms.suppliers.sectionGeneral")}>
          <TextInput
            field="supplier.code"
            name="code"
            defaultValue={v.code}
            required
            mono
            maxLength={32}
            placeholder="SANDBOX"
          />
          <TextInput
            field="supplier.name"
            name="name"
            defaultValue={v.name}
            required
            maxLength={80}
          />
          <SelectInput
            field="supplier.adapter"
            name="adapter"
            defaultValue={v.adapter}
            options={ADAPTERS}
            required
          />
          <TextInput
            field="supplier.secretRef"
            name="secretRef"
            defaultValue={v.secretRef}
            mono
            maxLength={80}
            placeholder="SUPPLIER_API_SECRET"
          />
          <MoneyInput field="supplier.balance" name="balance" defaultValue={v.balance} required />
          <MoneyInput
            field="supplier.lowBalanceThreshold"
            name="lowBalanceThreshold"
            defaultValue={v.lowBalanceThreshold}
            required
          />
          <Toggle field="supplier.active" name="active" defaultChecked={v.active} />
        </FormSection>
      </FormTab>
    </FormPage>
  );
}
