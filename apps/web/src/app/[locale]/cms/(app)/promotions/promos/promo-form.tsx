"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import {
  CheckGroup,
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
import { bpToPct } from "@/lib/percent";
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
          <TextInput
            field="promoCode.value"
            name="value"
            width="number"
            defaultValue={v.type === "PERCENT" ? bpToPct(Number(v.value), locale) : String(v.value)}
            required
          />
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
            aspect="aspect-video"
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

            <CheckGroup
              field="promoCode.scopeTiers"
              name="scopeTiers"
              values={v.scopeTiers}
              options={TIERS.map((tier) => ({
                value: tier,
                label: <CodeLabel domain="priceTier" code={tier} locale={locale} />,
              }))}
            />
            <CheckGroup
              field="promoCode.scopeCategories"
              name="scopeCategoryIds"
              values={v.scopeCategoryIds}
              options={choices.categories.map((c) => ({ value: c.id, label: c.nameId }))}
            />
            <CheckGroup
              field="promoCode.scopeGames"
              name="scopeGameIds"
              values={v.scopeGameIds}
              options={choices.games.map((g) => ({ value: g.id, label: g.nameId }))}
            />
            <CheckGroup
              field="promoCode.scopeMethods"
              name="scopeMethodCodes"
              values={v.scopeMethodCodes}
              options={choices.methods.map((m) => ({ value: m.code, label: m.nameId }))}
            />
          </div>
        </FormSection>
      </FormTab>
    </FormPage>
  );
}
