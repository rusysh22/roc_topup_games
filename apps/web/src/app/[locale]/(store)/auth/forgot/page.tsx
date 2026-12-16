import type { Metadata } from "next";

import { AuthCard } from "@/components/auth/auth-card";
import { ForgotForm } from "@/components/auth/auth-forms";

import { forgotPasswordAction } from "../actions";
import { readAuthPage, type AuthPageProps } from "../page-utils";

export async function generateMetadata({ params }: AuthPageProps): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === "en" ? "Forgot password" : "Lupa password", robots: { index: false } };
}

export default async function ForgotPage(props: AuthPageProps) {
  const { locale, t } = await readAuthPage(props);
  return (
    <AuthCard title={t("auth.forgot.title")} intro={t("auth.forgot.intro")}>
      <ForgotForm locale={locale} action={forgotPasswordAction.bind(null, locale)} />
    </AuthCard>
  );
}
