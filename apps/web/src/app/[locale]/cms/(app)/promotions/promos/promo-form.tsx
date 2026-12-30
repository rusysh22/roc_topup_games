"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import {
  BilingualInput,
  DateTimeInput,
  ImageInput,
  NumberInput,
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
import { fieldLabel } from "@/i18n/fields";
import { TIERS, type Tier } from "@/server/catalog/pricing";

export type PromoValues = {
  code: string;
  descriptionId: string;
  descriptionEn: string;
  type: "PERCENT" | "FLAT";
  value: string;
  maxDiscount: string;
  minSubtotal: string;
  quotaTotal: number;
  quotaPerUser: number;
  startsAt: string;
  endsAt: string;
  isPublic: boolean;
  newUserOnly: boolean;
  allowWithFlashSale: boolean;
  showStock: boolean;
  showCountdown: boolean;
  active: boolean;
  scopeCategoryIds: string[];
  scopeGameIds: string[];
  scopeMethodCodes: string[];
  scopeTiers: Tier[];
};

export type PromoScopeChoices = {
  categories: { id: string; nameId: string }[];
  games: { id: string; nameId: string }[];
  methods: { code: string; nameId: string }[];
};

export function PromoForm({
  locale,
  values,
  imageUrl,
  choices,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: PromoValues | null;
  imageUrl?: string;
  choices: PromoScopeChoices;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: PromoValues = values ?? {
    code: "",
    descriptionId: "",
    descriptionEn: "",
    type: "PERCENT",
    value: "1000",
    maxDiscount: "0",
    minSubtotal: "0",
    quotaTotal: 0,
    quotaPerUser: 0,
    startsAt: "",
    endsAt: "",
    isPublic: true,
    newUserOnly: false,
    allowWithFlashSale: false,
    showStock: true,
    showCountdown: false,
    active: true,
    scopeCategoryIds: [],
    scopeGameIds: [],
    scopeMethodCodes: [],
    scopeTiers: [],
  };

  const title = values ? values.code : t("cms.form.newTitle", { name: t("cms.items.promosList") });

  return (
    <FormPage
      locale={locale}
      isNew={values === null}
      title={title}
      badge={
        values ? (
          <CodeLabel domain="active" code={values.active ? "yes" : "no"} locale={locale} />
        ) : null
      }
      backHref={backHref}
      pager={pager}
      action={action}
      tabs={[
        { id: "general", label: t("cms.promoForm.tabs.general") },
        { id: "scope", label: t("cms.promoForm.tabs.scope") },
      ]}
      history={history}
    >
      <FormTab id="general">
        <FormSection title={t("cms.promoForm.sectionGeneral")}>
          <TextInput field="promoCode.code" name="code" defaultValue={v.code} required mono />
          <SelectInput
            field="promoCode.type"
            name="type"
            defaultValue={v.type}
            options={codeOptions("promoType", locale)}
            required
          />
          <NumberInput field="promoCode.value" name="value" defaultValue={v.value} required />
          <MoneyInput
            field="promoCode.maxDiscount"
            name="maxDiscount"
            defaultValue={BigInt(v.maxDiscount)}
          />
          <MoneyInput
            field="promoCode.minSubtotal"
            name="minSubtotal"
            defaultValue={BigInt(v.minSubtotal)}
          />
          <BilingualInput
            field="promoCode.description"
            names={["descriptionId", "descriptionEn"]}
            values={[v.descriptionId, v.descriptionEn]}
            maxLength={160}
          />
        </FormSection>

        <FormSection
          title={t("cms.promoForm.sectionImage")}
          intro={t("cms.promoForm.sectionImageIntro")}
        >
          <ImageInput
            field="promoCode.image"
            name="image"
            currentUrl={imageUrl}
            aspect="aspect-[5/2]"
          />
          {imageUrl ? <Toggle field="promoCode.removeImage" name="removeImage" /> : null}
        </FormSection>

        <FormSection title={t("cms.promoForm.sectionQuota")}>
          <NumberInput field="promoCode.quotaTotal" name="quotaTotal" defaultValue={v.quotaTotal} />
          <NumberInput
            field="promoCode.quotaPerUser"
            name="quotaPerUser"
            defaultValue={v.quotaPerUser}
          />
          <Toggle field="promoCode.showStock" name="showStock" defaultChecked={v.showStock} />
          <Toggle field="promoCode.isPublic" name="isPublic" defaultChecked={v.isPublic} />
          <Toggle field="promoCode.newUserOnly" name="newUserOnly" defaultChecked={v.newUserOnly} />
          <Toggle
            field="promoCode.allowWithFlashSale"
            name="allowWithFlashSale"
            defaultChecked={v.allowWithFlashSale}
          />
          <Toggle field="promoCode.active" name="active" defaultChecked={v.active} />
        </FormSection>
      </FormTab>

      <FormTab id="scope">
        <FormSection title={t("cms.promoForm.sectionScope")}>
          <DateTimeInput field="promoCode.startsAt" name="startsAt" defaultValue={v.startsAt} />
          <DateTimeInput field="promoCode.endsAt" name="endsAt" defaultValue={v.endsAt} />
          <Toggle
            field="promoCode.showCountdown"
            name="showCountdown"
            defaultChecked={v.showCountdown}
          />

          <div className="col-span-full space-y-4 border-t border-steel pt-4">
            <p className="text-[12px] text-fog">{t("cms.promoForm.allHint")}</p>

            <div>
              <div className="mb-2 text-[13px] font-medium text-fog">
                {fieldLabel("promoCode.scopeTiers", locale)}
              </div>
              <div className="flex flex-wrap gap-3">
                {TIERS.map((tier) => (
                  <label key={tier} className="inline-flex items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      name="scopeTiers"
                      value={tier}
                      defaultChecked={v.scopeTiers.includes(tier)}
                      className="size-4 accent-volt"
                    />
                    <CodeLabel domain="priceTier" code={tier} locale={locale} />
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[13px] font-medium text-fog">
                {fieldLabel("promoCode.scopeCategories", locale)}
              </div>
              <div className="flex flex-wrap gap-3">
                {choices.categories.map((c) => (
                  <label key={c.id} className="inline-flex items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      name="scopeCategoryIds"
                      value={c.id}
                      defaultChecked={v.scopeCategoryIds.includes(c.id)}
                      className="size-4 accent-volt"
                    />
                    <span>{c.nameId}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[13px] font-medium text-fog">
                {fieldLabel("promoCode.scopeGames", locale)}
              </div>
              <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto border border-steel bg-graphite p-3 sm:grid-cols-3">
                {choices.games.map((g) => (
                  <label key={g.id} className="inline-flex items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      name="scopeGameIds"
                      value={g.id}
                      defaultChecked={v.scopeGameIds.includes(g.id)}
                      className="size-4 accent-volt"
                    />
                    <span className="truncate">{g.nameId}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[13px] font-medium text-fog">
                {fieldLabel("promoCode.scopeMethods", locale)}
              </div>
              <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto border border-steel bg-graphite p-3 sm:grid-cols-3">
                {choices.methods.map((m) => (
                  <label key={m.code} className="inline-flex items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      name="scopeMethodCodes"
                      value={m.code}
                      defaultChecked={v.scopeMethodCodes.includes(m.code)}
                      className="size-4 accent-volt"
                    />
                    <span className="truncate">{m.nameId}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </FormSection>
      </FormTab>
    </FormPage>
  );
}
