"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { BilingualInput, DateTimeInput, SelectInput, TextInput } from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";

export type CmsPageValues = {
  slug: string;
  titleId: string;
  titleEn: string;
  bodyId: string;
  bodyEn: string;
  metaDescId: string;
  metaDescEn: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  startsAt: string;
  endsAt: string;
  sortOrder: number;
};

export function CmsPageForm({
  locale,
  values,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: CmsPageValues | null;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: CmsPageValues = values ?? {
    slug: "",
    titleId: "",
    titleEn: "",
    bodyId: "",
    bodyEn: "",
    metaDescId: "",
    metaDescEn: "",
    status: "ACTIVE",
    startsAt: "",
    endsAt: "",
    sortOrder: 0,
  };
  const title = values
    ? values.titleId
    : t("cms.form.newTitle", { name: t("cms.items.contentPages") });

  return (
    <FormPage
      locale={locale}
      isNew={values === null}
      title={title}
      badge={
        values ? <CodeLabel domain="publishStatus" code={values.status} locale={locale} /> : null
      }
      backHref={backHref}
      pager={pager}
      action={action}
      history={history}
    >
      <FormSection title={t("cms.items.contentPages")}>
        <TextInput field="cmsPage.slug" name="slug" defaultValue={v.slug} required mono />
        <SelectInput
          field="cmsPage.status"
          name="status"
          defaultValue={v.status}
          options={codeOptions("publishStatus", locale)}
          required
        />
        <BilingualInput
          field="cmsPage.title"
          names={["titleId", "titleEn"]}
          values={[v.titleId, v.titleEn]}
          required
          maxLength={120}
        />
        <BilingualInput
          field="cmsPage.body"
          names={["bodyId", "bodyEn"]}
          values={[v.bodyId, v.bodyEn]}
          required
          multiline
          maxLength={10000}
        />
        <BilingualInput
          field="cmsPage.metaDesc"
          names={["metaDescId", "metaDescEn"]}
          values={[v.metaDescId, v.metaDescEn]}
          maxLength={200}
        />
        <TextInput
          field="cmsPage.sortOrder"
          name="sortOrder"
          type="number"
          inputMode="numeric"
          defaultValue={v.sortOrder}
        />
        <DateTimeInput field="announcement.startsAt" name="startsAt" defaultValue={v.startsAt} />
        <DateTimeInput field="announcement.endsAt" name="endsAt" defaultValue={v.endsAt} />
      </FormSection>
    </FormPage>
  );
}
