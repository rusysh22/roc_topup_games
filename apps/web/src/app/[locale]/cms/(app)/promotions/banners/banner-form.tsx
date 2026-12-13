"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import {
  BilingualInput,
  DateTimeInput,
  ImageInput,
  SelectInput,
  TextInput,
} from "@/components/cms/fields";
import { FormPage, FormSection, FormTab } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";

export type BannerValues = {
  tagId: string;
  tagEn: string;
  titleId: string;
  accentId: string;
  afterId: string;
  titleEn: string;
  accentEn: string;
  afterEn: string;
  ctaId: string;
  ctaEn: string;
  href: string;
  big: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  sortOrder: number;
  startsAt: string;
  endsAt: string;
};

export function BannerForm({
  locale,
  values,
  imageUrl,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: BannerValues | null;
  imageUrl?: string;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: BannerValues = values ?? {
    tagId: "",
    tagEn: "",
    titleId: "",
    accentId: "",
    afterId: "",
    titleEn: "",
    accentEn: "",
    afterEn: "",
    ctaId: "",
    ctaEn: "",
    href: "/",
    big: "",
    status: "DRAFT",
    sortOrder: 0,
    startsAt: "",
    endsAt: "",
  };
  const title = values
    ? `${values.titleId}${values.accentId}${values.afterId}`
    : t("cms.form.newTitle", { name: t("cms.items.banners") });
  return (
    <FormPage
      locale={locale}
      title={title}
      badge={
        values ? <CodeLabel domain="publishStatus" code={values.status} locale={locale} /> : null
      }
      headerNote={
        values ? (
          <p className="text-[14px]" aria-label={t("cms.banner.preview")}>
            {values.titleId}
            <em className="text-volt not-italic">{values.accentId}</em>
            {values.afterId}
          </p>
        ) : null
      }
      backHref={backHref}
      pager={pager}
      action={action}
      isNew={!values}
      history={history}
      tabs={[
        { id: "main", label: t("cms.banner.tabs.main") },
        { id: "schedule", label: t("cms.banner.tabs.schedule") },
      ]}
    >
      <FormTab id="main">
        <FormSection
          title={t("cms.banner.sections.text")}
          intro={t("cms.banner.sections.textIntro")}
        >
          <BilingualInput
            field="banner.tag"
            names={["tagId", "tagEn"]}
            values={[v.tagId, v.tagEn]}
            maxLength={40}
          />
          <BilingualInput
            field="banner.title"
            names={["titleId", "titleEn"]}
            values={[v.titleId, v.titleEn]}
            required
            maxLength={60}
          />
          <BilingualInput
            field="banner.accent"
            names={["accentId", "accentEn"]}
            values={[v.accentId, v.accentEn]}
            maxLength={30}
          />
          <BilingualInput
            field="banner.after"
            names={["afterId", "afterEn"]}
            values={[v.afterId, v.afterEn]}
            maxLength={60}
          />
        </FormSection>
        <FormSection
          title={t("cms.banner.sections.link")}
          intro={t("cms.banner.sections.linkIntro")}
        >
          <BilingualInput
            field="banner.cta"
            names={["ctaId", "ctaEn"]}
            values={[v.ctaId, v.ctaEn]}
            maxLength={30}
          />
          <TextInput field="banner.href" name="href" defaultValue={v.href} mono maxLength={200} />
          <TextInput field="banner.big" name="big" defaultValue={v.big} maxLength={8} />
          <SelectInput
            field="banner.status"
            name="status"
            options={codeOptions("publishStatus", locale)}
            defaultValue={v.status}
            required
          />
          <TextInput
            field="banner.sortOrder"
            name="sortOrder"
            type="number"
            inputMode="numeric"
            defaultValue={v.sortOrder}
          />
        </FormSection>
      </FormTab>
      <FormTab id="schedule">
        <FormSection
          title={t("cms.banner.sections.schedule")}
          intro={t("cms.banner.sections.scheduleIntro")}
        >
          <DateTimeInput field="banner.startsAt" name="startsAt" defaultValue={v.startsAt} />
          <DateTimeInput field="banner.endsAt" name="endsAt" defaultValue={v.endsAt} />
        </FormSection>
        <FormSection
          title={t("cms.banner.sections.image")}
          intro={t("cms.banner.sections.imageIntro")}
        >
          <ImageInput
            field="banner.image"
            name="image"
            currentUrl={imageUrl}
            aspect="aspect-[16/6]"
          />
        </FormSection>
      </FormTab>
    </FormPage>
  );
}
