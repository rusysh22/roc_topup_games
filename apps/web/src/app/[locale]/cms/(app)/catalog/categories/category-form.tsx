"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { BilingualInput, TextInput, Toggle } from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

export type CategoryValues = {
  slug: string;
  nameId: string;
  nameEn: string;
  pointRateBp: number;
  sortOrder: number;
  active: boolean;
  noticeActive: boolean;
  noticeTitleId: string;
  noticeTitleEn: string;
  noticeId: string;
  noticeEn: string;
};

export function CategoryForm({
  locale,
  values,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: CategoryValues | null;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v = values ?? {
    slug: "",
    nameId: "",
    nameEn: "",
    pointRateBp: 100,
    sortOrder: 0,
    active: true,
    noticeActive: false,
    noticeTitleId: "",
    noticeTitleEn: "",
    noticeId: "",
    noticeEn: "",
  };
  return (
    <FormPage
      locale={locale}
      title={values ? values.nameId : t("cms.form.newTitle", { name: t("cms.items.categories") })}
      badge={
        values ? (
          <CodeLabel domain="active" code={values.active ? "yes" : "no"} locale={locale} />
        ) : null
      }
      backHref={backHref}
      pager={pager}
      action={action}
      isNew={!values}
      history={history}
    >
      <FormSection title={t("cms.game.sections.general")} intro={t("cms.intro.categories")}>
        <BilingualInput
          field="category.name"
          names={["nameId", "nameEn"]}
          values={[v.nameId, v.nameEn]}
          required
          maxLength={60}
        />
        <TextInput
          field="category.slug"
          name="slug"
          defaultValue={v.slug}
          required
          mono
          maxLength={60}
        />
        <TextInput
          field="category.pointRateBp"
          name="pointRateBp"
          type="number"
          inputMode="numeric"
          defaultValue={v.pointRateBp}
        />
        <TextInput
          field="category.sortOrder"
          name="sortOrder"
          type="number"
          inputMode="numeric"
          defaultValue={v.sortOrder}
        />
        <Toggle field="category.active" name="active" defaultChecked={v.active} />
      </FormSection>
      <FormSection title={t("cms.category.noticeSection")} intro={t("cms.category.noticeIntro")}>
        <Toggle field="category.noticeActive" name="noticeActive" defaultChecked={v.noticeActive} />
        <BilingualInput
          field="category.noticeTitle"
          names={["noticeTitleId", "noticeTitleEn"]}
          values={[v.noticeTitleId, v.noticeTitleEn]}
          maxLength={80}
        />
        <BilingualInput
          field="category.notice"
          names={["noticeId", "noticeEn"]}
          values={[v.noticeId, v.noticeEn]}
          multiline
          maxLength={1200}
        />
      </FormSection>
    </FormPage>
  );
}
