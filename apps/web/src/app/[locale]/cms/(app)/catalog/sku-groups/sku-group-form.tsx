"use client";

import type { Route } from "next";
import type { ReactNode } from "react";

import type { ComboOption } from "@/components/cms/combobox";
import { BilingualInput, SelectInput, TextInput } from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import { IconFields, type IconValues } from "@/components/cms/icon-fields";
import { NoticeFields, type NoticeValues } from "@/components/cms/notice-fields";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

export type SkuGroupValues = {
  gameId: string;
  nameId: string;
  nameEn: string;
  sortOrder: number;
} & NoticeValues &
  IconValues;

export function SkuGroupForm({
  locale,
  values,
  defaultGameId,
  games,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: SkuGroupValues | null;
  defaultGameId?: string;
  games: ComboOption[];
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const v: SkuGroupValues = values ?? {
    gameId: defaultGameId ?? "",
    nameId: "",
    nameEn: "",
    sortOrder: 0,
    noticeActive: false,
    noticeTitleId: "",
    noticeTitleEn: "",
    noticeId: "",
    noticeEn: "",
    iconPreset: "",
  };
  return (
    <FormPage
      locale={locale}
      title={values ? values.nameId : t("cms.form.newTitle", { name: t("cms.items.skuGroups") })}
      backHref={backHref}
      pager={pager}
      action={action}
      isNew={!values}
      history={history}
    >
      <FormSection title={t("cms.items.skuGroups")} intro={t("cms.intro.skuGroups")}>
        <SelectInput
          field="skuGroup.gameId"
          name="gameId"
          options={games}
          defaultValue={v.gameId}
          required
        />
        <BilingualInput
          field="skuGroup.name"
          names={["nameId", "nameEn"]}
          values={[v.nameId, v.nameEn]}
          required
          maxLength={60}
        />
        <TextInput
          field="skuGroup.sortOrder"
          name="sortOrder"
          type="number"
          inputMode="numeric"
          defaultValue={v.sortOrder}
        />
      </FormSection>
      <IconFields values={v} />
      <NoticeFields
        title={t("cms.notice.groupSection")}
        intro={t("cms.notice.groupIntro")}
        values={v}
      />
    </FormPage>
  );
}
