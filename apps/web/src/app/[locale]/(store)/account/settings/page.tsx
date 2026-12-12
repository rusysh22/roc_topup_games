import { notFound } from "next/navigation";

import { DemoActionButton } from "@/components/account/demo-action";
import { Panel, SectionHeader } from "@/components/account/parts";
import { SecurityPanel } from "@/components/account/security-panel";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { DEMO_USER } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";

/** Pengaturan — profil, keamanan (ACC-07 + PIN OI-13), bahasa, hapus akun (ACC-08). */
export default async function AccountSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const user = DEMO_USER;
  const profile = [
    { label: t("account.settings.name"), value: user.name, extra: null },
    {
      label: t("account.settings.email"),
      value: user.email,
      extra: (
        <span className="text-[13px] leading-5 text-volt">{t("account.settings.verified")}</span>
      ),
    },
    { label: t("account.settings.whatsapp"), value: user.whatsappMasked, extra: null },
  ];

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader as="h1" title={t("account.settings.title")} />

      <Panel labelledBy="set-profile">
        <SectionHeader
          id="set-profile"
          title={t("account.settings.profile")}
          action={<DemoActionButton locale={locale}>{t("account.settings.edit")}</DemoActionButton>}
        />
        <dl className="border-t border-steel">
          {profile.map((row) => (
            <div
              key={row.label}
              className="grid gap-1 border-b border-steel py-3 min-[601px]:grid-cols-[160px_1fr]"
            >
              <dt className="text-[13px] leading-6 text-fog">{row.label}</dt>
              <dd className="flex flex-wrap items-center gap-x-3">
                {row.value}
                {row.extra}
              </dd>
            </div>
          ))}
        </dl>
      </Panel>

      <Panel labelledBy="set-security">
        <SectionHeader id="set-security" title={t("account.settings.security")} />
        <p className="-mt-2 mb-3 text-[13px] leading-5 text-fog">
          {t("account.settings.securityNote")}
        </p>
        <SecurityPanel locale={locale} />
      </Panel>

      <Panel
        labelledBy="set-language"
        innerClassName="flex flex-wrap items-center justify-between gap-4"
      >
        <h2 id="set-language" className="t-h3">
          {t("account.settings.language")}
        </h2>
        <LanguageSwitcher locale={locale} />
      </Panel>

      <Panel
        labelledBy="set-delete"
        innerClassName="flex flex-wrap items-center justify-between gap-4"
      >
        <div>
          <h2 id="set-delete" className="t-h3">
            {t("account.settings.deleteAccount")}
          </h2>
          <p className="text-[13px] leading-5 text-fog">{t("account.settings.deleteNote")}</p>
        </div>
        <DemoActionButton locale={locale} variant="danger">
          {t("account.settings.deleteAccount")}
        </DemoActionButton>
      </Panel>
    </div>
  );
}
