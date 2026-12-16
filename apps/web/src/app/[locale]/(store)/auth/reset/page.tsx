import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { ResetForm } from "@/components/auth/auth-forms";
import { localePath } from "@/lib/routes";

import { resetPasswordAction } from "../actions";
import { readAuthPage, type AuthPageProps } from "../page-utils";

export async function generateMetadata({ params }: AuthPageProps): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "en" ? "Set a new password" : "Buat password baru",
    robots: { index: false },
  };
}

export default async function ResetPage(props: AuthPageProps) {
  const { locale, t, email } = await readAuthPage(props);
  if (!email) redirect(localePath(locale, "/auth/forgot"));
  return (
    <AuthCard title={t("auth.reset.title")} intro={t("auth.reset.intro", { email })}>
      <ResetForm locale={locale} action={resetPasswordAction.bind(null, locale, email)} />
    </AuthCard>
  );
}
