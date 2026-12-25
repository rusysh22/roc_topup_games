import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { SignUpForm } from "@/components/auth/auth-forms";
import { localePath, toRoute } from "@/lib/routes";
import { currentUser } from "@/server/user-session";

import { signUpAction } from "../actions";
import { type AuthPageProps, authTitle, readAuthPage } from "../page-utils";

export async function generateMetadata({ params }: AuthPageProps): Promise<Metadata> {
  const { locale } = await params;
  return { title: authTitle(locale, "signUp"), robots: { index: false } };
}

export default async function SignUpPage(props: AuthPageProps) {
  const { locale, t, next } = await readAuthPage(props);
  if (await currentUser()) redirect(toRoute(next || localePath(locale, "/account")));
  return (
    <AuthCard
      title={t("auth.signUp.title")}
      intro={t("auth.signUp.intro")}
      footer={t("auth.signIn.guestNote")}
    >
      <SignUpForm locale={locale} next={next} action={signUpAction.bind(null, locale, next)} />
    </AuthCard>
  );
}
