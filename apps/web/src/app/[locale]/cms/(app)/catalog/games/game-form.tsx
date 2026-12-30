"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import type { ComboOption } from "@/components/cms/combobox";
import {
  BilingualInput,
  ImageInput,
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

export type GameValues = {
  slug: string;
  nameId: string;
  nameEn: string;
  publisher: string;
  categoryId: string;
  accountSchemaId: string | null;
  deliveryType: "AUTO" | "MANUAL";
  supportsIdCheck: boolean;
  loginViaWhatsapp: boolean;
  region: string;
  regionGroup: string;
  initials: string;
  termsId: string;
  termsEn: string;
  howToId: string;
  howToEn: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  sortOrder: number;
};

export function GameForm({
  locale,
  values,
  coverUrl,
  iconUrl,
  categories,
  schemas,
  action,
  backHref,
  pager,
  history,
  headerNote,
}: {
  locale: Locale;
  values: GameValues | null;
  coverUrl?: string;
  iconUrl?: string;
  categories: ComboOption[];
  schemas: ComboOption[];
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
  headerNote?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: GameValues = values ?? {
    slug: "",
    nameId: "",
    nameEn: "",
    publisher: "",
    categoryId: categories[0]?.value ?? "",
    accountSchemaId: null,
    deliveryType: "AUTO",
    supportsIdCheck: false,
    loginViaWhatsapp: false,
    region: "",
    regionGroup: "",
    initials: "",
    termsId: "",
    termsEn: "",
    howToId: "",
    howToEn: "",
    status: "DRAFT",
    sortOrder: 0,
  };
  return (
    <FormPage
      locale={locale}
      title={values ? values.nameId : t("cms.form.newTitle", { name: t("cms.items.games") })}
      badge={
        values ? <CodeLabel domain="publishStatus" code={values.status} locale={locale} /> : null
      }
      steps={codeOptions("publishStatus", locale).map((o) => ({
        code: o.value,
        label: o.label,
        tone: o.tone,
      }))}
      currentStep={v.status}
      stepsLabel={fieldLabel("game.status", locale)}
      backHref={backHref}
      pager={pager}
      action={action}
      isNew={!values}
      history={history}
      headerNote={headerNote}
      tabs={[
        { id: "main", label: t("cms.game.tabs.main") },
        { id: "content", label: t("cms.game.tabs.content") },
        { id: "media", label: t("cms.game.tabs.media") },
      ]}
    >
      <FormTab id="main">
        <FormSection
          title={t("cms.game.sections.general")}
          intro={t("cms.game.sections.generalIntro")}
        >
          <BilingualInput
            field="game.name"
            names={["nameId", "nameEn"]}
            values={[v.nameId, v.nameEn]}
            required
            maxLength={80}
          />
          <TextInput
            field="game.slug"
            name="slug"
            defaultValue={v.slug}
            required
            mono
            maxLength={60}
          />
          <TextInput
            field="game.publisher"
            name="publisher"
            defaultValue={v.publisher}
            maxLength={80}
          />
          <SelectInput
            field="game.categoryId"
            name="categoryId"
            options={categories}
            defaultValue={v.categoryId}
            required
          />
          <SelectInput
            field="game.status"
            name="status"
            options={codeOptions("publishStatus", locale)}
            defaultValue={v.status}
            required
          />
          <TextInput
            field="game.sortOrder"
            name="sortOrder"
            type="number"
            inputMode="numeric"
            defaultValue={v.sortOrder}
          />
        </FormSection>
        <FormSection
          title={t("cms.game.sections.delivery")}
          intro={t("cms.game.sections.deliveryIntro")}
        >
          <SelectInput
            field="game.deliveryType"
            name="deliveryType"
            options={codeOptions("deliveryType", locale)}
            defaultValue={v.deliveryType}
            required
          />
          <SelectInput
            field="game.accountSchemaId"
            name="accountSchemaId"
            options={schemas}
            defaultValue={v.accountSchemaId}
            allowEmpty
          />
          <Toggle
            field="game.supportsIdCheck"
            name="supportsIdCheck"
            defaultChecked={v.supportsIdCheck}
          />
          <Toggle
            field="game.loginViaWhatsapp"
            name="loginViaWhatsapp"
            defaultChecked={v.loginViaWhatsapp}
          />
          <TextInput field="game.region" name="region" defaultValue={v.region} maxLength={20} />
          <TextInput
            field="game.regionGroup"
            name="regionGroup"
            defaultValue={v.regionGroup}
            mono
            maxLength={40}
          />
        </FormSection>
      </FormTab>
      <FormTab id="content">
        <FormSection
          title={t("cms.game.sections.content")}
          intro={t("cms.game.sections.contentIntro")}
          columns={1}
        >
          <BilingualInput
            field="game.howTo"
            names={["howToId", "howToEn"]}
            values={[v.howToId, v.howToEn]}
            multiline
            maxLength={5000}
          />
          <BilingualInput
            field="game.terms"
            names={["termsId", "termsEn"]}
            values={[v.termsId, v.termsEn]}
            multiline
            maxLength={5000}
          />
        </FormSection>
      </FormTab>
      <FormTab id="media">
        <FormSection title={t("cms.game.sections.media")} intro={t("cms.game.sections.mediaIntro")}>
          <ImageInput field="game.cover" name="cover" currentUrl={coverUrl} />
          <ImageInput field="game.icon" name="icon" currentUrl={iconUrl} aspect="aspect-square" />
          <TextInput
            field="game.initials"
            name="initials"
            defaultValue={v.initials}
            maxLength={3}
          />
        </FormSection>
      </FormTab>
    </FormPage>
  );
}
