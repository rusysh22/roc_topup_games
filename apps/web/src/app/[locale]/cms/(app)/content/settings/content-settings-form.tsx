"use client";

import { useActionState } from "react";

import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { Button } from "@/components/ui/button";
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
  const [state, formAction, pending] = useActionState(action, INITIAL_FORM_STATE);

  return (
    <main className="px-6 py-5 max-[600px]:px-3">
      <div className="mb-5">
        <h1 className="t-h2">{t("cms.items.contentSettings")}</h1>
        <p className="mt-1 text-[13.5px] text-fog">{t("cms.intro.contentSettings")}</p>
      </div>

      <form action={formAction} className="max-w-2xl space-y-5 border border-steel bg-carbon p-5">
        <div>
          <label htmlFor="cs-seo-id" className="mb-1.5 block text-[13px] font-medium text-fog">
            {t("cms.contentSettings.homeSeoId")}
          </label>
          <textarea
            id="cs-seo-id"
            name="seoId"
            rows={4}
            defaultValue={values.homeSeo.id}
            className="w-full border border-steel bg-graphite p-3 text-[14px] text-bone"
          />
        </div>

        <div>
          <label htmlFor="cs-seo-en" className="mb-1.5 block text-[13px] font-medium text-fog">
            {t("cms.contentSettings.homeSeoEn")}
          </label>
          <textarea
            id="cs-seo-en"
            name="seoEn"
            rows={4}
            defaultValue={values.homeSeo.en}
            className="w-full border border-steel bg-graphite p-3 text-[14px] text-bone"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cs-ftr-id" className="mb-1.5 block text-[13px] font-medium text-fog">
              {t("cms.contentSettings.footerId")}
            </label>
            <input
              id="cs-ftr-id"
              name="footerId"
              type="text"
              defaultValue={values.footer.noteId}
              className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
            />
          </div>
          <div>
            <label htmlFor="cs-ftr-en" className="mb-1.5 block text-[13px] font-medium text-fog">
              {t("cms.contentSettings.footerEn")}
            </label>
            <input
              id="cs-ftr-en"
              name="footerEn"
              type="text"
              defaultValue={values.footer.noteEn}
              className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cs-wa" className="mb-1.5 block text-[13px] font-medium text-fog">
              {t("cms.contentSettings.csWhatsapp")}
            </label>
            <input
              id="cs-wa"
              name="csWhatsapp"
              type="text"
              defaultValue={values.contactCs.whatsapp}
              className="h-10 w-full border border-steel bg-graphite px-3 font-mono text-[14px] text-bone"
            />
          </div>
          <div>
            <label htmlFor="cs-email" className="mb-1.5 block text-[13px] font-medium text-fog">
              {t("cms.contentSettings.csEmail")}
            </label>
            <input
              id="cs-email"
              name="csEmail"
              type="email"
              defaultValue={values.contactCs.email}
              className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cs-hr-id" className="mb-1.5 block text-[13px] font-medium text-fog">
              {t("cms.contentSettings.csHoursId")}
            </label>
            <input
              id="cs-hr-id"
              name="csHoursId"
              type="text"
              defaultValue={values.contactCs.hoursId}
              className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
            />
          </div>
          <div>
            <label htmlFor="cs-hr-en" className="mb-1.5 block text-[13px] font-medium text-fog">
              {t("cms.contentSettings.csHoursEn")}
            </label>
            <input
              id="cs-hr-en"
              name="csHoursEn"
              type="text"
              defaultValue={values.contactCs.hoursEn}
              className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
            />
          </div>
        </div>

        {state.status === "saved" ? (
          <p role="status" className="text-[13px] font-semibold text-volt">
            {t("cms.contentSettings.saved")}
          </p>
        ) : null}

        <Button type="submit" loading={pending} loadingLabel={t("cms.form.saving")}>
          {t("cms.form.save")}
        </Button>
      </form>
    </main>
  );
}
