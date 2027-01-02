"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { SelectInput, TextArea, TextInput, Toggle } from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import type { BlacklistKind } from "@/generated/prisma/enums";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";

export type BlacklistValues = {
  kind: BlacklistKind;
  value: string;
  reason: string;
  active: boolean;
};

export function BlacklistForm({
  locale,
  values,
  initial,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: BlacklistValues | null;
  /** Isi awal entri baru, mis. IP dari riwayat serangan. */
  initial?: Partial<BlacklistValues>;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: BlacklistValues = values ?? {
    kind: "PHONE",
    value: "",
    reason: "",
    active: true,
    ...initial,
  };
  const title = values
    ? values.value
    : t("cms.form.newTitle", { name: t("cms.items.customersBlacklist") });

  return (
    <FormPage
      locale={locale}
      isNew={values === null}
      title={title}
      badge={
        values ? (
          <div className="flex flex-wrap gap-2">
            <CodeLabel domain="blacklistKind" code={values.kind} locale={locale} />
            <CodeLabel domain="active" code={values.active ? "yes" : "no"} locale={locale} />
          </div>
        ) : null
      }
      backHref={backHref}
      pager={pager}
      action={action}
      history={history}
    >
      <FormSection title={t("cms.items.customersBlacklist")}>
        <SelectInput
          field="blacklist.kind"
          name="kind"
          options={codeOptions("blacklistKind", locale)}
          defaultValue={v.kind}
          required
        />
        <TextInput field="blacklist.value" name="value" defaultValue={v.value} mono required />
        <TextArea field="blacklist.reason" name="reason" defaultValue={v.reason} maxLength={300} />
        <Toggle field="blacklist.active" name="active" defaultChecked={v.active} />
      </FormSection>
    </FormPage>
  );
}
