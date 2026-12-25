import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Notice } from "@/components/auth/auth-parts";
import { AuthCard } from "@/components/auth/auth-card";
import { SignInForm } from "@/components/auth/sign-in-form";
import { localePath, toRoute } from "@/lib/routes";
import { googleConfigured } from "@/server/auth";
import { currentUser } from "@/server/user-session";

import {
  googleSignInAction,
  sendSignInOtpAction,
  signInOtpAction,
  signInPasswordAction,
} from "../actions";
import { type AuthPageProps, authTitle, readAuthPage } from "../page-utils";

export async function generateMetadata({ params }: AuthPageProps): Promise<Metadata> {
  const { locale } = await params;
  return { title: authTitle(locale, "signIn"), robots: { index: false } };
}

export default async function SignInPage(props: AuthPageProps) {
  const { locale, t, next, q } = await readAuthPage(props);
  if (await currentUser()) redirect(toRoute(next || localePath(locale, "/account")));

  const google = googleConfigured() ? googleSignInAction.bind(null, locale, next) : null;
  const notice =
    q("reset") === "1"
      ? t("auth.signIn.resetDone")
      : q("error") === "google"
        ? t("auth.errors.googleNotConfigured")
        : "";

  return (
    <AuthCard
      title={t("auth.signIn.title")}
      intro={t("auth.signIn.intro")}
      footer={t("auth.signIn.guestNote")}
    >
      {notice ? (
        <div className="mb-5">
          <Notice>{notice}</Notice>
        </div>
      ) : null}
      <SignInForm
        locale={locale}
        next={next}
        passwordAction={signInPasswordAction.bind(null, locale, next)}
        sendOtpAction={sendSignInOtpAction.bind(null, locale)}
        otpAction={signInOtpAction.bind(null, locale, next)}
        googleAction={google}
      />
    </AuthCard>
  );
}
