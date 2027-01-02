"use client";

import { BilingualInput, TextInput } from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator, type Locale } from "@/i18n";
import type { StoreContentConfig } from "@/server/content/service";

export function ContentSettingsForm({
  locale,
  values,
  action,
}: {
  locale: Locale;
  values: StoreContentConfig;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
}) {
  const t = createTranslator(locale);
  return (
    <FormPage
      settings
      locale={locale}
      title={t("cms.items.contentSettings")}
      intro={t("cms.intro.contentSettings")}
      action={action}
    >
      <FormSection title={t("cms.contentSettings.textSection")} columns={1}>
        <BilingualInput
          field="contentSetting.homeSeo"
          names={["seoId", "seoEn"]}
          values={[values.homeSeo.id, values.homeSeo.en]}
          multiline
        />
        <BilingualInput
          field="contentSetting.footerNote"
          names={["footerId", "footerEn"]}
          values={[values.footer.noteId, values.footer.noteEn]}
        />
      </FormSection>
      <FormSection title={t("cms.contentSettings.contactSection")}>
        <TextInput
          field="contentSetting.csWhatsapp"
          name="csWhatsapp"
          type="tel"
          defaultValue={values.contactCs.whatsapp}
        />
        <TextInput
          field="contentSetting.csEmail"
          name="csEmail"
          type="email"
          defaultValue={values.contactCs.email}
        />
        <BilingualInput
          field="contentSetting.csHours"
          names={["csHoursId", "csHoursEn"]}
          values={[values.contactCs.hoursId, values.contactCs.hoursEn]}
        />
      </FormSection>
    </FormPage>
  );
}
