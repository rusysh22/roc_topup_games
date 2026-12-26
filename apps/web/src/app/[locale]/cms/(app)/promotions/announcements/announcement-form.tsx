"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import {
  BilingualInput,
  DateTimeInput,
  SelectInput,
  TextInput,
  Toggle,
} from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";

export type AnnouncementValues = {
  textId: string;
  textEn: string;
  href: string;
  tone: string;
  sortOrder: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
};

export function AnnouncementForm({
  locale,
  values,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: AnnouncementValues | null;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: AnnouncementValues = values ?? {
    textId: "",
    textEn: "",
    href: "/promo",
    tone: "info",
    sortOrder: 0,
    startsAt: "",
    endsAt: "",
    active: true,
  };
  const title = values
    ? values.textId.slice(0, 48)
    : t("cms.form.newTitle", { name: t("cms.items.announcements") });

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
      <FormSection title={t("cms.items.announcements")}>
        <BilingualInput
          field="announcement.text"
          names={["textId", "textEn"]}
          values={[v.textId, v.textEn]}
          required
          maxLength={200}
        />
        <TextInput field="announcement.href" name="href" defaultValue={v.href} mono />
        <SelectInput
          field="announcement.tone"
          name="tone"
          defaultValue={v.tone === "volt" || v.tone === "fog" ? "info" : v.tone}
          // Kode lama volt/fog hanya untuk data lama → tidak ditawarkan lagi.
          options={codeOptions("announcementTone", locale).filter(
            (o) => o.value !== "volt" && o.value !== "fog",
          )}
          required
        />
        <TextInput
          field="announcement.sortOrder"
          name="sortOrder"
          type="number"
          inputMode="numeric"
          defaultValue={v.sortOrder}
        />
        <DateTimeInput field="announcement.startsAt" name="startsAt" defaultValue={v.startsAt} />
        <DateTimeInput field="announcement.endsAt" name="endsAt" defaultValue={v.endsAt} />
        <Toggle field="announcement.active" name="active" defaultChecked={v.active} />
      </FormSection>
    </FormPage>
  );
}
