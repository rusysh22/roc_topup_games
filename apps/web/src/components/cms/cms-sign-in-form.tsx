"use client";

import { useActionState } from "react";

import { FormAlert, PasswordField, useAuthT } from "@/components/auth/auth-parts";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { Turnstile } from "@/components/ui/turnstile";
import type { Locale } from "@/i18n/config";
import type { AuthFormState } from "@/server/auth-actions";

type Action = (prev: AuthFormState, form: FormData) => Promise<AuthFormState>;

const EMPTY: AuthFormState = {};

/**
 * Login CMS (09 §5): email + password akun yang diundang. Kode 2FA diminta di langkah
 * berikutnya (`/auth/two-factor`) — tidak ada masuk dengan kode email atau Google untuk CMS.
 */
export function CmsSignInForm({ locale, action }: { locale: Locale; action: Action }) {
  const { t, tk } = useAuthT(locale);
  const [state, submit, pending] = useActionState(action, EMPTY);
  return (
    <form action={submit} className="flex flex-col gap-4" noValidate>
      <FormAlert state={state} locale={locale} />
      <TextField
        label={t("auth.fields.email")}
        name="email"
        type="email"
        autoComplete="username"
        placeholder={t("auth.fields.emailPlaceholder")}
        defaultValue={state.values?.email ?? ""}
        error={tk(state.fields?.email)}
        required
      />
      <PasswordField
        locale={locale}
        label={t("auth.fields.password")}
        name="password"
        autoComplete="current-password"
        error={tk(state.fields?.password)}
        required
      />
      <Turnstile locale={locale} resetKey={state} />
      <Button type="submit" block size="lg" loading={pending} loadingLabel={t("common.processing")}>
        {t("auth.signIn.submit")}
      </Button>
    </form>
  );
}
