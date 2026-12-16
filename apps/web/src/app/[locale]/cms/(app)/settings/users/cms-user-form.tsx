"use client";

import type { Route } from "next";
import { useId, type ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { FormField, SelectInput, TextInput, Toggle } from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";
import type { FieldKey } from "@/i18n/fields";

/** Nilai baca-saja dengan label registry; `<output>` = elemen yang bisa diberi label. */
function ReadOnlyField({ field, children }: { field: FieldKey; children: ReactNode }) {
  const id = useId();
  return (
    <FormField field={field} htmlFor={id}>
      <output id={id} className="flex min-h-11 items-center break-all">
        {children}
      </output>
    </FormField>
  );
}

export type CmsUserValues = {
  email: string;
  name: string;
  role: string;
  active: boolean;
  linked: boolean;
  twoFactorEnabled: boolean;
  isSelf: boolean;
};

export function CmsUserForm({
  locale,
  values,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: CmsUserValues | null;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v = values ?? {
    email: "",
    name: "",
    role: "CS",
    active: true,
    linked: false,
    twoFactorEnabled: false,
    isSelf: false,
  };
  return (
    <FormPage
      locale={locale}
      title={values ? values.name : t("cms.form.newTitle", { name: t("cms.items.cmsUsers") })}
      badge={
        values ? (
          <CodeLabel domain="active" code={values.active ? "yes" : "no"} locale={locale} />
        ) : null
      }
      headerNote={values?.isSelf ? <span className="text-fog">{t("cms.cmsUser.you")}</span> : null}
      backHref={backHref}
      pager={pager}
      action={action}
      isNew={!values}
      history={history}
    >
      <FormSection
        title={t("cms.cmsUser.general")}
        intro={values ? undefined : t("cms.cmsUser.inviteNote")}
      >
        {values ? (
          <ReadOnlyField field="cmsUser.email">{values.email}</ReadOnlyField>
        ) : (
          <TextInput field="cmsUser.email" name="email" required maxLength={254} />
        )}
        <TextInput field="cmsUser.name" name="name" defaultValue={v.name} required maxLength={60} />
        <SelectInput
          field="cmsUser.role"
          name="role"
          options={codeOptions("cmsRole", locale)}
          defaultValue={v.role}
          required
        />
        <Toggle field="cmsUser.active" name="active" defaultChecked={v.active} />
      </FormSection>
      {values ? (
        <FormSection title={t("cms.cmsUser.access")}>
          <ReadOnlyField field="cmsUser.account">
            <CodeLabel
              domain="cmsAccount"
              code={values.linked ? "LINKED" : "INVITED"}
              locale={locale}
            />
          </ReadOnlyField>
          <ReadOnlyField field="cmsUser.twoFactor">
            <CodeLabel
              domain="twoFa"
              code={values.twoFactorEnabled ? "on" : "off"}
              locale={locale}
            />
          </ReadOnlyField>
        </FormSection>
      ) : null}
    </FormPage>
  );
}
