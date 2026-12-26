"use client";

import { useActionState } from "react";

import { Combobox } from "@/components/cms/combobox";
import { groupDigits } from "@/components/cms/fields";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { Button } from "@/components/ui/button";
import { createTranslator, type Locale } from "@/i18n";
import { STORE_EFFECTS, type StoreEffect } from "@/lib/store-effects";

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
    pointsRedeemMaxBp: number;
    fraudNewAccountThreshold: string;
    homeTrustMinTransactions: number;
    storeEffect: StoreEffect;
    storeEffectUntil: string;
  };
  action: (state: FormState, fd: FormData) => Promise<FormState>;
}) {
  const t = createTranslator(locale);
  const sep = locale === "id" ? "." : ",";
  const [state, formAction, pending] = useActionState(action, INITIAL_FORM_STATE);

  return (
    <div className="px-6 py-5 max-[600px]:px-3">
      <div className="mb-5">
        <h1 className="t-h2">{t("cms.items.storeSettings")}</h1>
        <p className="mt-1 text-[13.5px] text-fog">{t("cms.intro.storeSettings")}</p>
      </div>

      <form action={formAction} className="max-w-2xl space-y-5 border border-steel bg-carbon p-5">
        <div>
          <label htmlFor="st-rsl-mode" className="mb-1.5 block text-[13px] font-medium text-fog">
            {t("cms.storeSettings.resellerMode")}
          </label>
          <Combobox
            id="st-rsl-mode"
            name="resellerMode"
            required
            compact
            defaultValue={values.resellerMode}
            options={[
              { value: "FEE", label: "FEE" },
              { value: "MANUAL", label: "MANUAL" },
            ]}
            placeholder={t("cms.combobox.search")}
            emptyText={t("cms.combobox.empty")}
            clearLabel={t("cms.combobox.clear")}
          />
        </div>

        <div>
          <label htmlFor="st-rsl-fee" className="mb-1.5 block text-[13px] font-medium text-fog">
            {t("cms.storeSettings.resellerFee")}
          </label>
          <input
            id="st-rsl-fee"
            name="resellerActivationFee"
            type="text"
            inputMode="numeric"
            defaultValue={values.resellerActivationFee}
            className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
          />
        </div>

        <div>
          <label htmlFor="st-cs-thresh" className="mb-1.5 block text-[13px] font-medium text-fog">
            {t("cms.storeSettings.csRefundThreshold")}
          </label>
          <input
            id="st-cs-thresh"
            name="csRefundThreshold"
            type="text"
            inputMode="numeric"
            defaultValue={values.csRefundThreshold}
            className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
          />
        </div>

        <div>
          <label htmlFor="st-pts-bp" className="mb-1.5 block text-[13px] font-medium text-fog">
            {t("cms.storeSettings.pointsMaxBp")}
          </label>
          <input
            id="st-pts-bp"
            name="pointsRedeemMaxBp"
            type="number"
            min={0}
            max={10000}
            defaultValue={values.pointsRedeemMaxBp}
            className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
          />
        </div>

        <label className="flex items-center gap-3 text-[14px]">
          <input
            type="checkbox"
            name="autoRefundFailed"
            defaultChecked={values.autoRefundFailed}
            className="size-4 accent-volt"
          />
          <span>{t("cms.storeSettings.autoRefundFailed")}</span>
        </label>

        <label className="flex items-center gap-3 text-[14px]">
          <input
            type="checkbox"
            name="pointsEarnEnabled"
            defaultChecked={values.pointsEarnEnabled}
            className="size-4 accent-volt"
          />
          <span>{t("cms.storeSettings.pointsEarnEnabled")}</span>
        </label>

        <div>
          <label
            htmlFor="st-fraud-thresh"
            className="mb-1.5 block text-[13px] font-medium text-fog"
          >
            {t("cms.storeSettings.fraudThreshold")}
          </label>
          <input
            id="st-fraud-thresh"
            name="fraudNewAccountThreshold"
            type="text"
            inputMode="numeric"
            defaultValue={values.fraudNewAccountThreshold}
            className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
          />
        </div>

        <div>
          <label htmlFor="st-trust-min" className="mb-1.5 block text-[13px] font-medium text-fog">
            {t("cms.storeSettings.homeTrustMin")}
          </label>
          <input
            id="st-trust-min"
            name="homeTrustMinTransactions"
            inputMode="numeric"
            autoComplete="off"
            defaultValue={groupDigits(String(values.homeTrustMinTransactions), sep)}
            onInput={(e) => {
              e.currentTarget.value = groupDigits(e.currentTarget.value, sep);
            }}
            className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
          />
        </div>

        <fieldset className="space-y-4 border-t border-steel pt-5">
          <legend className="mb-1 text-[14px] font-semibold">
            {t("cms.storeSettings.effectSection")}
          </legend>
          <div>
            <label htmlFor="st-effect" className="mb-1.5 block text-[13px] font-medium text-fog">
              {t("cms.storeSettings.effect")}
            </label>
            <Combobox
              id="st-effect"
              name="storeEffect"
              required
              compact
              defaultValue={values.storeEffect}
              describedBy="st-effect-help"
              options={STORE_EFFECTS.map((e) => ({
                value: e,
                label: t(`cms.storeSettings.effects.${e}`),
              }))}
              placeholder={t("cms.combobox.search")}
              emptyText={t("cms.combobox.empty")}
              clearLabel={t("cms.combobox.clear")}
            />
            <p id="st-effect-help" className="mt-1.5 text-[12px] text-fog">
              {t("cms.storeSettings.effectHelp")}
            </p>
          </div>
          <div>
            <label
              htmlFor="st-effect-until"
              className="mb-1.5 block text-[13px] font-medium text-fog"
            >
              {t("cms.storeSettings.effectUntil")}
            </label>
            <input
              id="st-effect-until"
              name="storeEffectUntil"
              type="date"
              defaultValue={values.storeEffectUntil}
              className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
            />
          </div>
        </fieldset>

        {state.status === "saved" ? (
          <p className="text-[13px] text-volt">{t("cms.form.saved")}</p>
        ) : state.status === "error" ? (
          <p className="text-[13px] text-peach">{t("cms.order.actions.actionFailed")}</p>
        ) : null}

        <Button type="submit" size="sm" loading={pending} loadingLabel={t("cms.form.saving")}>
          {t("cms.form.save")}
        </Button>
      </form>
    </div>
  );
}
