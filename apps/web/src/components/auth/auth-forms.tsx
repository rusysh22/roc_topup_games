"use client";

import { Check, Wand2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { Turnstile } from "@/components/ui/turnstile";
import type { Locale } from "@/i18n/config";
import { COUNTRY_CODES } from "@/lib/checkout/account";
import { cx } from "@/lib/cx";
import { localePath, toRoute } from "@/lib/routes";
import { suggestUsernamesAction } from "@/app/[locale]/(store)/auth/actions";
import { USERNAME_MAX, usernameProblem } from "@/lib/auth/username";
import type { AuthFormState } from "@/server/auth-actions";

import { FormAlert, OtpField, PasswordField, useAuthT } from "./auth-parts";

type Action = (prev: AuthFormState, form: FormData) => Promise<AuthFormState>;
const EMPTY: AuthFormState = {};

/** Checkbox persegi 20px (07 §7: tanpa pill), label bisa diklik, target ≥ 44px. */
function Checkbox({
  name,
  label,
  error,
  defaultChecked,
}: {
  name: string;
  label: string;
  error?: string;
  defaultChecked?: boolean;
}) {
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[14px]">
        <span className="relative grid size-5 shrink-0 place-items-center">
          <input
            type="checkbox"
            name={name}
            defaultChecked={defaultChecked}
            aria-invalid={error ? true : undefined}
            className={cx(
              "peer size-5 cursor-pointer appearance-none border bg-graphite checked:border-volt checked:bg-volt",
              error ? "border-peach" : "border-steel",
            )}
          />
          <Check
            size={14}
            strokeWidth={2.5}
            aria-hidden="true"
            className="pointer-events-none absolute text-volt-ink opacity-0 peer-checked:opacity-100"
          />
        </span>
        <span>{label}</span>
      </label>
      {error ? (
        <p role="alert" className="mt-1 text-[13px] text-peach">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function SubmitButton({
  pending,
  label,
  locale,
}: {
  pending: boolean;
  label: string;
  locale: Locale;
}) {
  const { t } = useAuthT(locale);
  return (
    <Button type="submit" block size="lg" loading={pending} loadingLabel={t("common.processing")}>
      {label}
    </Button>
  );
}

/**
 * Username unik (D-042) dengan bantuan isi: tombol "Buat otomatis" mengisi saran pertama dari
 * nama/email yang belum dipakai, chip saran bisa diketuk, dan ketersediaan dicek saat mengetik
 * (jeda 400 ms). Server tetap memvalidasi ulang saat daftar.
 */
function UsernameField({
  locale,
  formRef,
  defaultValue,
  error,
}: {
  locale: Locale;
  formRef: RefObject<HTMLFormElement | null>;
  defaultValue: string;
  error?: string;
}) {
  const { t, tk } = useAuthT(locale);
  const [value, setValue] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "checking" | "ok" | "taken" | "invalid">("idle");
  const [busy, setBusy] = useState(false);
  const seed = useRef(0);

  function readNameEmail() {
    const form = formRef.current;
    const get = (n: string) =>
      (form?.elements.namedItem(n) as HTMLInputElement | null)?.value ?? "";
    return { name: get("name"), email: get("email") };
  }

  async function generate(fill: boolean) {
    setBusy(true);
    seed.current = (seed.current + 1) % 1000;
    try {
      const res = await suggestUsernamesAction({ ...readNameEmail(), seed: seed.current });
      setSuggestions(res.suggestions);
      if (fill && res.suggestions[0]) {
        setValue(res.suggestions[0]);
        setStatus("ok");
      }
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const v = value.trim();
    if (!v) return;
    if (usernameProblem(v)) return;
    const timer = window.setTimeout(async () => {
      setStatus("checking");
      const res = await suggestUsernamesAction({ ...readNameEmail(), check: v });
      setStatus(res.check ?? "idle");
      if (res.check === "taken") setSuggestions(res.suggestions);
    }, 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const problem = value.trim() ? usernameProblem(value) : null;
  const shownStatus = problem ? "invalid" : value.trim() ? status : "idle";
  const hint =
    shownStatus === "ok"
      ? t("auth.fields.usernameOk")
      : shownStatus === "taken"
        ? t("auth.errors.username.taken")
        : shownStatus === "checking"
          ? t("auth.fields.usernameChecking")
          : problem
            ? tk(`auth.errors.username.${problem}`)
            : t("auth.fields.usernameHint");
  return (
    <div>
      <TextField
        label={t("auth.fields.username")}
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={USERNAME_MAX + 1}
        placeholder={t("auth.fields.usernamePlaceholder")}
        value={value}
        onChange={(e) => {
          setValue(e.target.value.replace(/\s/g, "").toLowerCase());
          setStatus("idle");
        }}
        hint={
          <span
            className={cx(
              shownStatus === "ok" && "text-success",
              (shownStatus === "taken" || shownStatus === "invalid") && "text-peach",
            )}
            data-testid="username-status"
          >
            {hint}
          </span>
        }
        error={error}
        required
        leading={<span className="pl-3.5 text-[15px] font-semibold text-fog">@</span>}
        suffix={
          <button
            type="button"
            onClick={() => void generate(true)}
            disabled={busy}
            className="mr-1.5 flex h-9 items-center gap-1.5 border border-steel px-2.5 text-[12px] font-semibold whitespace-nowrap transition-colors hover:border-volt hover:text-volt disabled:opacity-50"
            data-testid="username-generate"
          >
            <Wand2 size={14} aria-hidden="true" />
            {t("auth.fields.usernameGenerate")}
          </button>
        }
      />
      {suggestions.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] text-fog">{t("auth.fields.usernameSuggest")}</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setValue(s);
                setStatus("ok");
              }}
              className={cx(
                "border px-2 py-0.5 text-[12px] font-semibold transition-colors",
                s === value
                  ? "border-volt bg-volt text-volt-ink"
                  : "border-steel hover:border-volt",
              )}
            >
              @{s}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function SignUpForm({
  locale,
  next,
  action,
}: {
  locale: Locale;
  next: string;
  action: Action;
}) {
  const { t, tk } = useAuthT(locale);
  const [state, submit, pending] = useActionState(action, EMPTY);
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <div className="flex flex-col gap-5">
      <form ref={formRef} action={submit} className="flex flex-col gap-4" noValidate>
        <FormAlert state={state} locale={locale} />
        <TextField
          label={t("auth.fields.name")}
          name="name"
          autoComplete="nickname"
          placeholder={t("auth.fields.namePlaceholder")}
          defaultValue={state.values?.name ?? ""}
          error={tk(state.fields?.name)}
          required
        />
        <TextField
          label={t("auth.fields.email")}
          name="email"
          type="email"
          autoComplete="email"
          placeholder={t("auth.fields.emailPlaceholder")}
          defaultValue={state.values?.email ?? ""}
          error={tk(state.fields?.email)}
          required
        />
        <UsernameField
          key={state.values?.username ?? ""}
          locale={locale}
          formRef={formRef}
          defaultValue={state.values?.username ?? ""}
          error={tk(state.fields?.username)}
        />
        <TextField
          label={t("auth.fields.phone")}
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder={t("auth.fields.phonePlaceholder")}
          hint={t("auth.fields.phoneHint")}
          defaultValue={state.values?.phone ?? ""}
          error={tk(state.fields?.phone)}
          required
          leading={
            <select
              name="cc"
              aria-label={t("auth.fields.countryCode")}
              defaultValue={state.values?.cc ?? "62"}
              className="num h-full cursor-pointer bg-transparent pr-1 pl-3 text-[14px] font-medium outline-none"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code} className="bg-graphite">
                  {c.iso} +{c.code}
                </option>
              ))}
            </select>
          }
        />
        <PasswordField
          locale={locale}
          label={t("auth.fields.password")}
          name="password"
          autoComplete="new-password"
          hint={tk("auth.fields.passwordHint")}
          error={tk(state.fields?.password)}
          required
        />
        <PasswordField
          locale={locale}
          label={t("auth.fields.passwordConfirm")}
          name="confirm"
          autoComplete="new-password"
          error={tk(state.fields?.confirm)}
          required
        />
        <Checkbox name="agree" label={t("auth.signUp.agree")} error={tk(state.fields?.agree)} />
        <Turnstile locale={locale} resetKey={state} />
        <SubmitButton pending={pending} label={t("auth.signUp.submit")} locale={locale} />
      </form>
      <p className="text-center text-[14px] text-fog">
        {t("auth.signUp.haveAccount")}{" "}
        <Link
          href={toRoute(
            `${localePath(locale, "/auth/sign-in")}${next ? `?next=${encodeURIComponent(next)}` : ""}`,
          )}
          className="font-semibold text-volt hover:underline"
        >
          {t("auth.signUp.signInLink")}
        </Link>
      </p>
    </div>
  );
}

export function VerifyForm({
  locale,
  action,
  resendAction,
}: {
  locale: Locale;
  action: Action;
  resendAction: Action;
}) {
  const { t, tk } = useAuthT(locale);
  const [state, submit, pending] = useActionState(action, EMPTY);
  const [resend, resendSubmit, resendPending] = useActionState(resendAction, EMPTY);
  return (
    <div className="flex flex-col gap-4">
      <form action={submit} className="flex flex-col gap-4" noValidate>
        <FormAlert state={state} locale={locale} />
        <OtpField locale={locale} error={tk(state.fields?.otp)} />
        <SubmitButton pending={pending} label={t("auth.verify.submit")} locale={locale} />
      </form>
      <form action={resendSubmit} className="flex flex-col gap-3">
        <FormAlert state={resend} locale={locale} />
        <Button
          type="submit"
          variant="ghost"
          block
          loading={resendPending}
          loadingLabel={t("common.processing")}
        >
          {t("auth.verify.resend")}
        </Button>
      </form>
    </div>
  );
}

export function ForgotForm({ locale, action }: { locale: Locale; action: Action }) {
  const { t, tk } = useAuthT(locale);
  const [state, submit, pending] = useActionState(action, EMPTY);
  return (
    <form action={submit} className="flex flex-col gap-4" noValidate>
      <FormAlert state={state} locale={locale} />
      <TextField
        label={t("auth.fields.email")}
        name="email"
        type="email"
        autoComplete="email"
        placeholder={t("auth.fields.emailPlaceholder")}
        defaultValue={state.values?.email ?? ""}
        error={tk(state.fields?.email)}
        required
      />
      <Turnstile locale={locale} resetKey={state} />
      <SubmitButton pending={pending} label={t("auth.forgot.submit")} locale={locale} />
      <Link
        href={localePath(locale, "/auth/sign-in")}
        className="self-center text-[14px] text-fog hover:text-bone"
      >
        {t("auth.forgot.back")}
      </Link>
    </form>
  );
}

export function ResetForm({ locale, action }: { locale: Locale; action: Action }) {
  const { t, tk } = useAuthT(locale);
  const [state, submit, pending] = useActionState(action, EMPTY);
  return (
    <form action={submit} className="flex flex-col gap-4" noValidate>
      <FormAlert state={state} locale={locale} />
      <OtpField locale={locale} error={tk(state.fields?.otp)} />
      <PasswordField
        locale={locale}
        label={t("auth.fields.passwordNew")}
        name="password"
        autoComplete="new-password"
        hint={tk("auth.fields.passwordHint")}
        error={tk(state.fields?.password)}
        required
      />
      <PasswordField
        locale={locale}
        label={t("auth.fields.passwordConfirm")}
        name="confirm"
        autoComplete="new-password"
        error={tk(state.fields?.confirm)}
        required
      />
      <SubmitButton pending={pending} label={t("auth.reset.submit")} locale={locale} />
    </form>
  );
}

export function TwoFactorForm({
  locale,
  totpAction,
  backupAction,
  allowTrust = true,
}: {
  locale: Locale;
  totpAction: Action;
  backupAction: Action;
  allowTrust?: boolean;
}) {
  const { t, tk } = useAuthT(locale);
  const [mode, setMode] = useState<"totp" | "backup">("totp");
  const [totp, totpSubmit, totpPending] = useActionState(totpAction, EMPTY);
  const [backup, backupSubmit, backupPending] = useActionState(backupAction, EMPTY);
  const state = mode === "totp" ? totp : backup;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] text-fog">
        {mode === "totp" ? t("auth.twoFactor.intro") : t("auth.twoFactor.introBackup")}
      </p>
      <form
        key={mode}
        action={mode === "totp" ? totpSubmit : backupSubmit}
        className="flex flex-col gap-4"
        noValidate
      >
        <FormAlert state={state} locale={locale} />
        {mode === "totp" ? (
          <OtpField
            locale={locale}
            name="code"
            label={t("auth.fields.totp")}
            hint={null}
            error={tk(totp.fields?.code)}
          />
        ) : (
          <TextField
            label={t("auth.fields.backupCode")}
            name="code"
            autoComplete="off"
            required
            error={tk(backup.fields?.code)}
            className="font-mono"
          />
        )}
        {allowTrust ? <Checkbox name="trust" label={t("auth.twoFactor.trust")} /> : null}
        <SubmitButton
          pending={mode === "totp" ? totpPending : backupPending}
          label={t("auth.twoFactor.submit")}
          locale={locale}
        />
      </form>
      <Button
        variant="ghost"
        block
        onClick={() => setMode((m) => (m === "totp" ? "backup" : "totp"))}
      >
        {mode === "totp" ? t("auth.twoFactor.useBackup") : t("auth.twoFactor.useApp")}
      </Button>
    </div>
  );
}
