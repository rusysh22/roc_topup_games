"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import {
  BilingualInput,
  MoneyInput,
  SelectInput,
  TextInput,
  Toggle,
} from "@/components/cms/fields";
import { FormPage, FormSection, FormTab } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";

export type PaymentMethodValues = {
  code: string;
  group: string;
  gateway: string;
  nameId: string;
  nameEn: string;
  feeFlat: bigint;
  feeBp: number;
  feePaidBy: string;
  minAmount: bigint;
  maxAmount: bigint;
  expiryMinutes: number;
  sortOrder: number;
  active: boolean;
};

const GATEWAYS = [{ value: "SANDBOX_FAKE", label: "SANDBOX_FAKE (Dev)" }];

export function PaymentMethodForm({
  locale,
  values,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: PaymentMethodValues | null;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: PaymentMethodValues = values ?? {
    code: "",
    group: "QRIS",
    gateway: "SANDBOX_FAKE",
    nameId: "",
    nameEn: "",
    feeFlat: 0n,
    feeBp: 0,
    feePaidBy: "BUYER",
    minAmount: 1000n,
    maxAmount: 0n,
    expiryMinutes: 60,
    sortOrder: 0,
    active: true,
  };

  return (
    <FormPage
      locale={locale}
      title={
        values ? values.nameId : t("cms.form.newTitle", { name: t("cms.items.paymentMethods") })
      }
      badge={
        values ? (
          <CodeLabel domain="active" code={values.active ? "yes" : "no"} locale={locale} />
        ) : null
      }
      backHref={backHref}
      pager={pager}
      action={action}
      isNew={!values}
      tabs={[
        { id: "main", label: t("cms.paymentMethod.tabs.main") },
        { id: "fees", label: t("cms.paymentMethod.tabs.fees") },
      ]}
      history={history}
    >
      <FormTab id="main">
        <FormSection
          title={t("cms.paymentMethod.sections.general")}
          intro={t("cms.paymentMethod.sections.generalIntro")}
        >
          <BilingualInput
            field="paymentMethod.name"
            names={["nameId", "nameEn"]}
            values={[v.nameId, v.nameEn]}
            required
            maxLength={60}
          />
          <TextInput
            field="paymentMethod.code"
            name="code"
            defaultValue={v.code}
            required
            mono
            maxLength={32}
          />
          <SelectInput
            field="paymentMethod.group"
            name="group"
            options={codeOptions("paymentGroup", locale)}
            defaultValue={v.group}
            required
          />
          <SelectInput
            field="paymentMethod.gateway"
            name="gateway"
            options={GATEWAYS}
            defaultValue={v.gateway}
            required
          />
        </FormSection>

        <FormSection
          title={t("cms.paymentMethod.sections.status")}
          intro={t("cms.paymentMethod.sections.statusIntro")}
        >
          <TextInput
            field="paymentMethod.sortOrder"
            name="sortOrder"
            type="number"
            inputMode="numeric"
            defaultValue={v.sortOrder}
          />
          <Toggle field="paymentMethod.active" name="active" defaultChecked={v.active} />
        </FormSection>
      </FormTab>

      <FormTab id="fees">
        <FormSection
          title={t("cms.paymentMethod.sections.fees")}
          intro={t("cms.paymentMethod.sections.feesIntro")}
        >
          <MoneyInput
            field="paymentMethod.feeFlat"
            name="feeFlat"
            defaultValue={v.feeFlat}
            required
          />
          <TextInput
            field="paymentMethod.feeBp"
            name="feeBp"
            type="number"
            inputMode="numeric"
            defaultValue={v.feeBp}
            required
          />
          <SelectInput
            field="paymentMethod.feePaidBy"
            name="feePaidBy"
            options={codeOptions("feePaidBy", locale)}
            defaultValue={v.feePaidBy}
            required
          />
          <TextInput
            field="paymentMethod.expiryMinutes"
            name="expiryMinutes"
            type="number"
            inputMode="numeric"
            defaultValue={v.expiryMinutes}
            required
          />
          <MoneyInput
            field="paymentMethod.minAmount"
            name="minAmount"
            defaultValue={v.minAmount}
            required
          />
          <MoneyInput
            field="paymentMethod.maxAmount"
            name="maxAmount"
            defaultValue={v.maxAmount}
            required
          />
        </FormSection>
      </FormTab>
    </FormPage>
  );
}
