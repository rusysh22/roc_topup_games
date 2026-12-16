import type { Metadata } from "next";

import { AuthCard } from "@/components/auth/auth-card";
import { TwoFactorForm } from "@/components/auth/auth-forms";

import { twoFactorAction } from "../actions";
import { readAuthPage, type AuthPageProps } from "../page-utils";

export async function generateMetadata({ params }: AuthPageProps): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "en" ? "Two-step verification" : "Verifikasi dua langkah",
    robots: { index: false },
  };
}

/** Tantangan 2FA setelah password/OTP benar (cookie tantangan dari Better Auth, 10 menit). */
export default async function TwoFactorPage(props: AuthPageProps) {
  const { locale, t, next } = await readAuthPage(props);
  return (
    <AuthCard title={t("auth.twoFactor.title")}>
      <TwoFactorForm
        locale={locale}
        totpAction={twoFactorAction.bind(null, locale, next, "totp")}
        backupAction={twoFactorAction.bind(null, locale, next, "backup")}
      />
    </AuthCard>
  );
}
