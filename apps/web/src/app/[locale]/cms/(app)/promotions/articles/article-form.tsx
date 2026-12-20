"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import type { ComboOption } from "@/components/cms/combobox";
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

export type ArticleValues = {
  slug: string;
  tag: string;
  titleId: string;
  titleEn: string;
  excerptId: string;
  excerptEn: string;
  bodyId: string;
  bodyEn: string;
  gameId: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  publishedAt: string;
};

export function ArticleForm({
  locale,
  values,
  games,
  imageUrl,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: ArticleValues | null;
  games: readonly ComboOption[];
  imageUrl?: string;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: ArticleValues = values ?? {
    slug: "",
    tag: "",
    titleId: "",
    titleEn: "",
    excerptId: "",
    excerptEn: "",
    bodyId: "",
    bodyEn: "",
    gameId: "",
    status: "DRAFT",
    publishedAt: "",
  };
  return (
    <FormPage
      locale={locale}
      title={values ? values.titleId : t("cms.form.newTitle", { name: t("cms.items.articles") })}
      badge={
        values ? <CodeLabel domain="publishStatus" code={values.status} locale={locale} /> : null
      }
      backHref={backHref}
      pager={pager}
      action={action}
      isNew={!values}
      history={history}
      tabs={[
        { id: "main", label: t("cms.article.tabs.main") },
        { id: "body", label: t("cms.article.tabs.body") },
      ]}
    >
      <FormTab id="main">
        <FormSection
          title={t("cms.article.sections.card")}
          intro={t("cms.article.sections.cardIntro")}
        >
          <BilingualInput
            field="article.title"
            names={["titleId", "titleEn"]}
            values={[v.titleId, v.titleEn]}
            required
            maxLength={120}
          />
          <TextInput
            field="article.slug"
            name="slug"
            defaultValue={v.slug}
            mono
            required
            maxLength={60}
          />
          <TextInput field="article.tag" name="tag" defaultValue={v.tag} maxLength={24} />
          <SelectInput
            field="article.gameId"
            name="gameId"
            options={games}
            defaultValue={v.gameId}
            allowEmpty
          />
          <SelectInput
            field="article.status"
            name="status"
            options={codeOptions("publishStatus", locale)}
            defaultValue={v.status}
            required
          />
          <DateTimeInput
            field="article.publishedAt"
            name="publishedAt"
            defaultValue={v.publishedAt}
          />
          <ImageInput
            field="article.image"
            name="image"
            currentUrl={imageUrl}
            aspect="aspect-[16/9]"
          />
        </FormSection>
      </FormTab>
      <FormTab id="body">
        <FormSection
          title={t("cms.article.sections.body")}
          intro={t("cms.article.sections.bodyIntro")}
        >
          <BilingualInput
            field="article.excerpt"
            names={["excerptId", "excerptEn"]}
            values={[v.excerptId, v.excerptEn]}
            multiline
            maxLength={240}
          />
          <BilingualInput
            field="article.body"
            names={["bodyId", "bodyEn"]}
            values={[v.bodyId, v.bodyEn]}
            multiline
            maxLength={20000}
          />
        </FormSection>
      </FormTab>
    </FormPage>
  );
}
