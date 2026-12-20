"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
import { Turnstile } from "@/components/ui/turnstile";
import type { Locale } from "@/i18n/config";
import { localePath, toRoute } from "@/lib/routes";
import type { AuthFormState } from "@/server/auth-actions";

import { FormAlert, OtpField, PasswordField, useAuthT } from "./auth-parts";

type Action = (prev: AuthFormState, form: FormData) => Promise<AuthFormState>;
type Mode = "password" | "otp";

const EMPTY: AuthFormState = {};

/** Form masuk (ACC-01): password atau kode email, ditambah Google bila dikonfigurasi. */
export function SignInForm({
  locale,
  next,
  passwordAction,
  sendOtpAction,
  otpAction,
  googleAction,
}: {
  locale: Locale;
  next: string;
  passwordAction: Action;
  sendOtpAction: Action;
  otpAction: Action;
  googleAction: (() => Promise<void>) | null;
}) {
  const { t, tk } = useAuthT(locale);
  const [mode, setMode] = useState<Mode>("password");
  const [pwState, pwSubmit, pwPending] = useActionState(passwordAction, EMPTY);
  const [sendState, sendSubmit, sendPending] = useActionState(sendOtpAction, EMPTY);
  const [otpState, otpSubmit, otpPending] = useActionState(otpAction, EMPTY);

  // Langkah OTP kedua aktif setelah kode terkirim, atau bila verifikasi kode gagal.
  const otpStep = otpState.step === "otp" || sendState.step === "otp";
  const otpEmail = otpState.values?.email ?? sendState.values?.email ?? "";
  const forgotHref = toRoute(`${localePath(locale, "/auth/forgot")}`);

  return (
    <div className="flex flex-col gap-5">
      <SegmentedTabs<Mode>
        idBase="sign-in"
        label={t("auth.signIn.methods")}
        value={mode}
        onValueChange={setMode}
        items={[
          { value: "password", label: t("auth.signIn.tabPassword") },
          { value: "otp", label: t("auth.signIn.tabOtp") },
        ]}
      />

      <div id="sign-in-panel" role="tabpanel" aria-labelledby={`sign-in-tab-${mode}`}>
        {mode === "password" ? (
          <form action={pwSubmit} className="flex flex-col gap-4" noValidate>
            <FormAlert state={pwState} locale={locale} />
            <TextField
              label={t("auth.fields.login")}
              name="login"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={t("auth.fields.loginPlaceholder")}
              defaultValue={pwState.values?.login ?? ""}
              error={tk(pwState.fields?.login)}
              required
            />
            <PasswordField
              locale={locale}
              label={t("auth.fields.password")}
              name="password"
              autoComplete="current-password"
              error={tk(pwState.fields?.password)}
              required
            />
            <Link href={forgotHref} className="-mt-1 self-end text-[14px] text-fog hover:text-bone">
              {t("auth.signIn.forgot")}
            </Link>
            <Turnstile locale={locale} resetKey={pwState} />
            <Button
              type="submit"
              block
              size="lg"
              loading={pwPending}
              loadingLabel={t("common.processing")}
            >
              {t("auth.signIn.submit")}
            </Button>
          </form>
        ) : otpStep ? (
          <form action={otpSubmit} className="flex flex-col gap-4" noValidate>
            <FormAlert state={otpState} locale={locale} />
            {!otpState.error ? (
              <p role="status" className="text-[14px] text-fog">
                {t("auth.signIn.otpSentTo", { email: otpEmail })}
              </p>
            ) : null}
            <input type="hidden" name="email" value={otpEmail} />
            <OtpField locale={locale} error={tk(otpState.fields?.otp)} />
            <Button
              type="submit"
              block
              size="lg"
              loading={otpPending}
              loadingLabel={t("common.processing")}
            >
              {t("auth.signIn.otpSubmit")}
            </Button>
          </form>
        ) : (
          <form action={sendSubmit} className="flex flex-col gap-4" noValidate>
            <p className="text-[14px] text-fog">{t("auth.signIn.otpIntro")}</p>
            <FormAlert state={sendState} locale={locale} />
            <TextField
              label={t("auth.fields.email")}
              name="email"
              type="email"
              autoComplete="email"
              placeholder={t("auth.fields.emailPlaceholder")}
              defaultValue={sendState.values?.email ?? ""}
              error={tk(sendState.fields?.email)}
              required
            />
            <Turnstile locale={locale} resetKey={sendState} />
            <Button
              type="submit"
              block
              size="lg"
              loading={sendPending}
              loadingLabel={t("common.processing")}
            >
              {t("auth.signIn.otpSend")}
            </Button>
          </form>
        )}
      </div>

      {googleAction ? (
        <>
          <div className="flex items-center gap-3 text-[13px] text-fog" aria-hidden="true">
            <span className="h-px flex-1 bg-steel" />
            {t("auth.signIn.or")}
            <span className="h-px flex-1 bg-steel" />
          </div>
          <form action={googleAction}>
            <Button type="submit" variant="secondary" block size="lg">
              {t("auth.signIn.google")}
            </Button>
          </form>
        </>
      ) : null}

      <p className="text-center text-[14px] text-fog">
        {t("auth.signIn.noAccount")}{" "}
        <Link
          href={toRoute(
            `${localePath(locale, "/auth/sign-up")}${next ? `?next=${encodeURIComponent(next)}` : ""}`,
          )}
          className="font-semibold text-volt hover:underline"
        >
          {t("auth.signIn.signUpLink")}
        </Link>
      </p>
    </div>
  );
}
