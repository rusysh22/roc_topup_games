"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { BilingualInput, Toggle } from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import type { NotificationChannel } from "@/generated/prisma/enums";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

export type NotificationTemplateValues = {
  id: string;
  event: string;
  channel: NotificationChannel;
  nameId: string;
  nameEn: string;
  subjectId: string;
  subjectEn: string;
  bodyId: string;
  bodyEn: string;
  active: boolean;
};

export function NotificationTemplateForm({
  locale,
  values,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: NotificationTemplateValues;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const title = locale === "en" && values.nameEn ? values.nameEn : values.nameId;

  return (
    <FormPage
      locale={locale}
      isNew={false}
      title={title}
      badge={
        <div className="flex flex-wrap items-center gap-2">
          <CodeLabel domain="notificationEvent" code={values.event} locale={locale} />
          <CodeLabel domain="notificationChannel" code={values.channel} locale={locale} />
          <CodeLabel domain="active" code={values.active ? "yes" : "no"} locale={locale} />
        </div>
      }
      backHref={backHref}
      pager={pager}
      action={action}
      history={history}
    >
      <FormSection title={t("cms.items.contentNotifications")}>
        <BilingualInput
          field="notificationTemplate.name"
          names={["nameId", "nameEn"]}
          values={[values.nameId, values.nameEn]}
          required
          maxLength={120}
        />
        <BilingualInput
          field="notificationTemplate.subject"
          names={["subjectId", "subjectEn"]}
          values={[values.subjectId, values.subjectEn]}
          maxLength={160}
        />
        <BilingualInput
          field="notificationTemplate.body"
          names={["bodyId", "bodyEn"]}
          values={[values.bodyId, values.bodyEn]}
          required
          multiline
          maxLength={4000}
        />
        <Toggle field="notificationTemplate.active" name="active" defaultChecked={values.active} />
      </FormSection>
    </FormPage>
  );
}
