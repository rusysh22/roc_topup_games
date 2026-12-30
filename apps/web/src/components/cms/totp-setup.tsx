"use client";

import { Download, ExternalLink, QrCode, Type } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";

import { PasswordField } from "@/components/auth/auth-parts";
import { Button, ButtonLink, buttonClasses } from "@/components/ui/button";
import { CodeBadge } from "@/components/ui/code-badge";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { createTranslator, type MessageKey } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

import {
  prepareTotpAction,
  verifyTotpAction,
  type SetupResult,
} from "@/app/[locale]/cms/setup-2fa/actions";

export type TotpSetupData = { uri: string; secret: string; qrSvg: string };

/** Kunci Base32 dikelompokkan 4 karakter agar mudah diketik manual. */
function groupKey(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

function StepNo({ n, done }: { n: number; done?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid size-7 shrink-0 place-items-center text-[13px] font-bold",
        done ? "bg-volt text-volt-ink" : "border border-steel bg-graphite text-bone",
      )}
    >
      {n}
    </span>
  );
}

function Step({ n, title, children }: { n: number; title: string; children?: ReactNode }) {
  return (
    <li className="flex gap-3 border-t border-steel py-5">
      <StepNo n={n} />
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">{title}</h2>
        {children}
      </div>
    </li>
  );
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="border-l-2 border-peach bg-peach-tint px-3 py-2 text-[14px] text-peach"
    >
      {children}
    </p>
  );
}

/**
 * Pendaftaran 2FA pertama kali untuk CMS: QR, kunci manual, atau tautan "buka di aplikasi"
 * tampil langsung. Setelah kode benar → kode cadangan (salin/unduh) → masuk CMS.
 */
export function TotpSetup({
  locale,
  email,
  setup,
  enabled,
}: {
  locale: Locale;
  email: string;
  setup: TotpSetupData | null;
  enabled: boolean;
}) {
  const t = createTranslator(locale);
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"qr" | "key">("qr");
  const [backup, setBackup] = useState<string[] | null>(null);
  const cmsHref = localePath(locale, "/cms");

  const fail = (res: Extract<SetupResult, { ok: false }>) =>
    setError(t(res.error as MessageKey, res.vars));

  // ----- Selesai: kode cadangan sekali tampil.
  if (backup) {
    const text = backup.join("\n");
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="border-l-2 border-volt bg-volt-tint px-3 py-2 text-[14px]">
          {t("cms.setup2fa.done")}
        </p>
        <h2 className="t-h3">{t("accountLive.twoFa.backupTitle")}</h2>
        <p className="text-[14px] text-fog">{t("accountLive.twoFa.backupIntro")}</p>
        <ul className="grid grid-cols-2 gap-2 font-mono text-[14px]">
          {backup.map((c) => (
            <li key={c} className="border border-steel bg-graphite px-3 py-2">
              {c}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                toast({ tone: "success", title: t("cms.setup2fa.copied") });
              } catch {
                // Clipboard ditolak: pengguna tetap bisa memilih teks / mengunduh.
              }
            }}
          >
            {t("cms.setup2fa.copyAll")}
          </Button>
          <a
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(`${t("accountLive.twoFa.backupTitle")} — ${email}\n\n${text}\n`)}`}
            download="rusydani-diamond-backup-codes.txt"
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            <Download size={16} strokeWidth={1.5} aria-hidden="true" />
            {t("cms.setup2fa.download")}
          </a>
        </div>
        <ButtonLink href={cmsHref} block size="lg">
          {t("cms.setup2fa.openCms")}
        </ButtonLink>
      </div>
    );
  }

  if (enabled) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="border-l-2 border-volt bg-volt-tint px-3 py-2 text-[14px]">
          {t("accountLive.twoFa.cmsReady")}
        </p>
        <ButtonLink href={cmsHref} block size="lg">
          {t("cms.setup2fa.openCms")}
        </ButtonLink>
      </div>
    );
  }

  // ----- Rahasia belum dibuat (sudah masuk dari toko): konfirmasi password sekali.
  if (!setup) {
    return (
      <form
        className="flex flex-col gap-4"
        noValidate
        action={(form) =>
          startTransition(async () => {
            const res = await prepareTotpAction(locale, String(form.get("password") ?? ""));
            if (!res.ok) return fail(res);
            setError("");
          })
        }
      >
        <p className="text-[14px] text-fog">{t("cms.setup2fa.passwordIntro")}</p>
        {error ? <Alert>{error}</Alert> : null}
        <PasswordField
          locale={locale}
          label={t("auth.fields.password")}
          name="password"
          autoComplete="current-password"
          required
        />
        <Button
          type="submit"
          block
          size="lg"
          loading={pending}
          loadingLabel={t("common.processing")}
        >
          {t("cms.setup2fa.showQr")}
        </Button>
      </form>
    );
  }

  return (
    <ol className="flex flex-col">
      <Step n={1} title={t("cms.setup2fa.step1")}>
        <p className="mt-1 text-[14px] text-fog">{t("cms.setup2fa.step1Info")}</p>
      </Step>

      <Step n={2} title={t("cms.setup2fa.step2")}>
        <div role="tablist" aria-label={t("cms.setup2fa.step2")} className="mt-3 flex gap-2">
          {(
            [
              ["qr", QrCode, t("cms.setup2fa.tabQr")],
              ["key", Type, t("cms.setup2fa.tabKey")],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => setMode(id)}
              className={cx(
                "inline-flex h-9 items-center justify-center gap-2 border px-3 text-[13px] font-semibold whitespace-nowrap transition-colors duration-[140ms] max-[600px]:flex-1 max-[600px]:px-2",
                mode === id
                  ? "border-volt text-volt"
                  : "border-steel text-fog hover:border-bone hover:text-bone",
              )}
            >
              <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {mode === "qr" ? (
          <div role="tabpanel" className="mt-4 flex flex-wrap items-center gap-5">
            <div className="bg-bone p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- SVG data URL buatan server */}
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(setup.qrSvg)}`}
                alt={t("accountLive.twoFa.qrLabel")}
                width={184}
                height={184}
              />
            </div>
            <p className="max-w-[28ch] text-[14px] text-fog">{t("cms.setup2fa.qrInfo")}</p>
          </div>
        ) : (
          <div role="tabpanel" className="mt-4 flex flex-col gap-3">
            <CodeBadge
              code={groupKey(setup.secret)}
              copyValue={setup.secret}
              locale={locale}
              label={t("cms.setup2fa.key")}
            />
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
              <dt className="text-fog">{t("cms.setup2fa.account")}</dt>
              <dd className="break-all">{email}</dd>
              <dt className="text-fog">{t("cms.setup2fa.type")}</dt>
              <dd>{t("cms.setup2fa.typeValue")}</dd>
            </dl>
          </div>
        )}

        <a
          href={setup.uri}
          className="mt-4 inline-flex items-center gap-2 text-[14px] font-semibold text-volt underline-offset-4 hover:underline"
        >
          <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />
          {t("cms.setup2fa.openApp")}
        </a>
        <p className="mt-1 text-[13px] text-fog">{t("cms.setup2fa.openAppInfo")}</p>
      </Step>

      <Step n={3} title={t("cms.setup2fa.step3")}>
        <form
          noValidate
          className="mt-3 flex flex-col gap-3"
          action={(form) =>
            startTransition(async () => {
              const res = await verifyTotpAction(locale, String(form.get("code") ?? ""));
              if (!res.ok) return fail(res);
              setError("");
              setBackup(res.backupCodes ?? []);
              toast({ tone: "success", title: t("account.twoFa.enabled") });
            })
          }
        >
          {error ? <Alert>{error}</Alert> : null}
          <div className="flex flex-wrap items-end gap-3">
            <TextField
              label={t("account.twoFa.code")}
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              hint={t("account.twoFa.codeHint")}
              className="font-mono tracking-[0.3em]"
              containerClassName="w-[200px]"
            />
            <Button
              type="submit"
              size="lg"
              loading={pending}
              loadingLabel={t("common.processing")}
              className="mb-6"
            >
              {t("account.twoFa.verify")}
            </Button>
          </div>
        </form>
      </Step>
    </ol>
  );
}
