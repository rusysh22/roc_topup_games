import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { VerifyForm } from "@/components/auth/auth-forms";
import { localePath } from "@/lib/routes";

import { resendVerificationAction, verifyEmailAction } from "../actions";
import { readAuthPage, type AuthPageProps } from "../page-utils";

export async function generateMetadata({ params }: AuthPageProps): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === "en" ? "Verify email" : "Verifikasi email", robots: { index: false } };
}

export default async function VerifyPage(props: AuthPageProps) {
  const { locale, t, next, email } = await readAuthPage(props);
  if (!email) {
    return (
      <AuthCard title={t("auth.verify.title")} intro={t("auth.verify.missingEmail")}>
        <Link href={localePath(locale, "/auth/sign-in")} className="font-semibold text-volt">
          {t("auth.signUp.signInLink")}
        </Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard
      title={t("auth.verify.title")}
      intro={t("auth.verify.intro", { email })}
      footer={
        <Link href={localePath(locale, "/auth/sign-up")} className="hover:text-bone">
          {t("auth.verify.wrongEmail")}
        </Link>
      }
    >
      <VerifyForm
        locale={locale}
        action={verifyEmailAction.bind(null, locale, email, next)}
        resendAction={resendVerificationAction.bind(null, locale, email)}
      />
    </AuthCard>
  );
}
