"use client";

import {
  DateTimeInput,
  MoneyInput,
  NumberInput,
  SelectInput,
  TextInput,
  Toggle,
} from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator, type Locale } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { STORE_EFFECTS, type StoreEffect } from "@/lib/store-effects";
import {
  DEFAULT_STORE_FONT,
  STORE_FONTS,
  STORE_FONT_NAMES,
  type StoreFont,
} from "@/lib/store-fonts";

export function StoreSettingsForm({
  locale,
  values,
  action,
}: {
  locale: Locale;
  values: {
    resellerMode: "FEE" | "MANUAL";
    resellerActivationFee: string;
    csRefundThreshold: string;
    autoRefundFailed: boolean;
    pointsEarnEnabled: boolean;
    /** Persen, mis. "50" atau "33,5". */
    pointsRedeemMaxPct: string;
    fraudNewAccountThreshold: string;
    homeTrustMinTransactions: number;
    storeEffect: StoreEffect;
    storeEffectUntil: string;
    storeFont: StoreFont;
  };
  action: (state: FormState, fd: FormData) => Promise<FormState>;
}) {
  const t = createTranslator(locale);

  return (
    <FormPage
      settings
      locale={locale}
      title={t("cms.items.storeSettings")}
      intro={t("cms.intro.storeSettings")}
      action={action}
    >
      <FormSection title={t("cms.storeSettings.resellerSection")}>
        <SelectInput
          field="storeSetting.resellerMode"
          name="resellerMode"
          required
          defaultValue={values.resellerMode}
          options={codeOptions("resellerMode", locale)}
        />
        <MoneyInput
          field="storeSetting.resellerActivationFee"
          name="resellerActivationFee"
          defaultValue={BigInt(values.resellerActivationFee)}
          required
        />
      </FormSection>

      <FormSection title={t("cms.storeSettings.refundSection")}>
        <MoneyInput
          field="storeSetting.csRefundThreshold"
          name="csRefundThreshold"
          defaultValue={BigInt(values.csRefundThreshold)}
          required
        />
        <Toggle
          field="storeSetting.autoRefundFailed"
          name="autoRefundFailed"
          defaultChecked={values.autoRefundFailed}
        />
      </FormSection>

      <FormSection title={t("cms.storeSettings.pointsSection")}>
        <TextInput
          field="storeSetting.pointsRedeemMaxPct"
          name="pointsRedeemMaxPct"
          defaultValue={values.pointsRedeemMaxPct}
          suffix="%"
          width="number"
          required
        />
        <Toggle
          field="storeSetting.pointsEarnEnabled"
          name="pointsEarnEnabled"
          defaultChecked={values.pointsEarnEnabled}
        />
      </FormSection>

      <FormSection title={t("cms.storeSettings.ordersSection")}>
        <MoneyInput
          id="st-fraud-thresh"
          field="storeSetting.fraudNewAccountThreshold"
          name="fraudNewAccountThreshold"
          defaultValue={BigInt(values.fraudNewAccountThreshold)}
          required
        />
        <NumberInput
          field="storeSetting.homeTrustMinTransactions"
          name="homeTrustMinTransactions"
          defaultValue={values.homeTrustMinTransactions}
          required
        />
      </FormSection>

      <FormSection title={t("cms.storeSettings.effectSection")}>
        <SelectInput
          id="st-effect"
          field="storeSetting.storeEffect"
          name="storeEffect"
          required
          defaultValue={values.storeEffect}
          options={STORE_EFFECTS.map((e) => ({
            value: e,
            label: t(`cms.storeSettings.effects.${e}`),
          }))}
        />
        <DateTimeInput
          field="storeSetting.storeEffectUntil"
          name="storeEffectUntil"
          dateOnly
          defaultValue={values.storeEffectUntil}
        />
      </FormSection>

      <FormSection
        title={t("cms.storeSettings.fontSection")}
        intro={t("cms.storeSettings.fontHelp")}
        columns={1}
      >
        <div data-testid="store-font">
          <div className="grid grid-cols-3 gap-2.5 max-[600px]:grid-cols-1">
            {STORE_FONTS.map((font) => (
              <label
                key={font}
                data-font={font}
                className="flex cursor-pointer flex-col gap-2 border border-steel bg-graphite p-3 font-sans transition-colors hover:border-fog has-checked:border-volt has-focus-visible:outline-2 has-focus-visible:outline-volt"
              >
                <span className="flex items-center gap-2 text-[14px] font-semibold text-bone">
                  <input
                    type="radio"
                    name="storeFont"
                    value={font}
                    defaultChecked={values.storeFont === font}
                    className="size-4 shrink-0 accent-volt"
                  />
                  {STORE_FONT_NAMES[font]}
                </span>
                <span className="text-[13px] text-bone">
                  {t("cms.storeSettings.fontSample")}
                  <b className="mt-0.5 block text-[17px]">Rp 1.234.567</b>
                </span>
                {font === DEFAULT_STORE_FONT ? (
                  <span className="text-[12px] text-fog">{t("cms.storeSettings.fontDefault")}</span>
                ) : null}
              </label>
            ))}
          </div>
        </div>
      </FormSection>
    </FormPage>
  );
}
