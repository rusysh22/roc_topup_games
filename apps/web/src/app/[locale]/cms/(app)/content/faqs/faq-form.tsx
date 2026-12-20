"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { BilingualInput, TextInput, Toggle } from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

export type FaqValues = {
  category: string;
  questionId: string;
  questionEn: string;
  answerId: string;
  answerEn: string;
  sortOrder: number;
  active: boolean;
};

export function FaqForm({
  locale,
  values,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: FaqValues | null;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: FaqValues = values ?? {
    category: "order",
    questionId: "",
    questionEn: "",
    answerId: "",
    answerEn: "",
    sortOrder: 0,
    active: true,
  };
  const title = values
    ? values.questionId.slice(0, 64)
    : t("cms.form.newTitle", { name: t("cms.items.contentFaqs") });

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
      history={history}
    >
      <FormSection title={t("cms.items.contentFaqs")}>
        <TextInput field="faq.category" name="category" defaultValue={v.category} required />
        <TextInput
          field="faq.sortOrder"
          name="sortOrder"
          type="number"
          inputMode="numeric"
          defaultValue={v.sortOrder}
        />
        <BilingualInput
          field="faq.question"
          names={["questionId", "questionEn"]}
          values={[v.questionId, v.questionEn]}
          required
          maxLength={200}
        />
        <BilingualInput
          field="faq.answer"
          names={["answerId", "answerEn"]}
          values={[v.answerId, v.answerEn]}
          required
          multiline
          maxLength={4000}
        />
        <Toggle field="faq.active" name="active" defaultChecked={v.active} />
      </FormSection>
    </FormPage>
  );
}
