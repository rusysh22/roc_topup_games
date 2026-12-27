"use client";

import { KeyRound, LockKeyhole, Monitor, ShieldCheck, Smartphone } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";

import {
  changePasswordAction,
  confirmTwoFactorAction,
  disableTwoFactorAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  setPinAction,
  startTwoFactorAction,
  type AccountActionResult,
  type TwoFactorSetup,
} from "@/app/[locale]/(store)/account/actions";
import { PasswordField } from "@/components/auth/auth-parts";
import { Button } from "@/components/ui/button";
import { CodeBadge } from "@/components/ui/code-badge";
import { Dialog } from "@/components/ui/dialog";
import { InfoTip } from "@/components/ui/info-tip";
import { MetaRow } from "@/components/ui/meta";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { createTranslator, type MessageKey } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeShortWib } from "@/lib/format";
import { describeUserAgent } from "@/lib/user-agent";

import { IconTile, StateChip, type Tone } from "./parts";

/**
 * Keamanan akun — ACC-07 dengan Better Auth: ganti password (perangkat lain keluar), 2FA TOTP
 * (QR asli + kode cadangan), sesi aktif + cabut. PIN transaksi (D-039) wajib saat bayar saldo.
 */

export type SessionRow = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
  updatedAt: Date;
  current: boolean;
};

function StatusText({ on, locale }: { on: boolean; locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <StateChip tone={on ? "success" : "orange"}>
      {on ? t("account.settings.on") : t("account.settings.off")}
    </StateChip>
  );
}

function SecurityRow({
  icon,
  tone,
  title,
  info,
  status,
  action,
  stacked = false,
}: {
  icon: ReactNode;
  tone: Tone;
  title: string;
  info: string;
  status?: ReactNode;
  action?: ReactNode;
  /** Tombol selalu turun penuh di bawah judul (kolom sempit). */
  stacked?: boolean;
}) {
  return (
    // Feedback R11: kolom tetap — ikon | judul + (i) | status rata kanan | tombol lebar seragam,
    // sehingga chip On/Off dan tombol setiap baris lurus satu garis. HP: tombol turun penuh.
    <li className="flex flex-wrap items-center gap-x-3.5 gap-y-3 border border-steel bg-graphite/40 p-3.5 transition-colors duration-[140ms] hover:border-ash">
      <IconTile tone={tone}>{icon}</IconTile>
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <p className="min-w-0 leading-5 font-semibold">{title}</p>
        <InfoTip label={title}>{info}</InfoTip>
      </div>
      <div className="flex min-w-[56px] shrink-0 justify-end">{status}</div>
      <div
        className={cx(
          "shrink-0 [&>*]:w-full",
          stacked ? "w-full pl-[54px]" : "w-[176px] max-[600px]:w-full max-[600px]:pl-[54px]",
        )}
      >
        {action}
      </div>
    </li>
  );
}

/** Ringkasan: 3 segmen (password, 2FA, PIN) — hijau bila aktif. */
function SecurityMeter({ checks, locale }: { checks: boolean[]; locale: Locale }) {
  const t = createTranslator(locale);
  const on = checks.filter(Boolean).length;
  const full = on === checks.length;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3 border border-steel bg-graphite/40 p-3.5">
      <IconTile tone={full ? "success" : "gold"}>
        <ShieldCheck size={22} strokeWidth={1.75} />
      </IconTile>
      <div className="min-w-[180px] flex-1">
        <p className="text-[12px] font-semibold tracking-wide text-fog uppercase">
          {t("account.settings.securityLevel")}
        </p>
        <p className="font-semibold">
          {t("account.settings.securityScore", { on, total: checks.length })}
        </p>
        <p className="text-[13px] leading-5 text-fog">
          {full ? t("account.settings.securityStrong") : t("account.settings.securityWeak")}
        </p>
      </div>
      <div className="flex w-[180px] gap-1.5 max-[600px]:w-full" aria-hidden="true">
        {checks.map((c, i) => (
          <span
            key={i}
            className={cx("h-2 flex-1", c ? (full ? "bg-success" : "bg-gold") : "bg-steel")}
          />
        ))}
      </div>
    </div>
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

export function SecurityPanel({
  locale,
  twoFactorEnabled,
  hasPassword,
  hasPin = false,
  isCms,
  sessions,
  compact = false,
}: {
  locale: Locale;
  twoFactorEnabled: boolean;
  hasPassword: boolean;
  hasPin?: boolean;
  isCms: boolean;
  sessions: SessionRow[];
  /** Hanya baris 2FA & PIN (halaman saran setelah masuk, D-051). */
  compact?: boolean;
}) {
  const t = createTranslator(locale);
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const tr = (r: Extract<AccountActionResult, { ok: false }>) => t(r.error as MessageKey, r.vars);

  // ----- ganti password
  const [pwOpen, setPwOpen] = useState(false);
  const [pwError, setPwError] = useState<{ field?: string; text: string } | null>(null);

  // ----- PIN transaksi (D-039)
  const [pinOpen, setPinOpen] = useState(false);
  const [pinError, setPinError] = useState<{ field?: string; text: string } | null>(null);

  // ----- 2FA: "password" → "setup" (QR + kode) → "backup" (tampilkan kode cadangan)
  const [tfStep, setTfStep] = useState<"closed" | "password" | "setup" | "backup" | "disable">(
    "closed",
  );
  const [tfError, setTfError] = useState("");
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);

  function closeTf() {
    setTfStep("closed");
    setTfError("");
    setSetup(null);
  }

  const others = sessions.filter((s) => !s.current);

  return (
    <div>
      {compact ? null : (
        <SecurityMeter checks={[hasPassword, twoFactorEnabled, hasPin]} locale={locale} />
      )}
      <ul className="flex flex-col gap-2.5">
        {compact ? null : (
          <SecurityRow
            tone="teal"
            icon={<LockKeyhole size={20} strokeWidth={1.5} aria-hidden="true" />}
            title={t("account.settings.password")}
            info={
              hasPassword ? t("accountLive.password.info") : t("accountLive.password.noPassword")
            }
            status={<StatusText on={hasPassword} locale={locale} />}
            action={
              hasPassword ? (
                <Button variant="secondary" size="sm" onClick={() => setPwOpen(true)}>
                  {t("account.settings.changePassword")}
                </Button>
              ) : null
            }
          />
        )}
        <SecurityRow
          stacked={compact}
          tone="success"
          icon={<ShieldCheck size={20} strokeWidth={1.5} aria-hidden="true" />}
          title={t("account.settings.twoFa")}
          info={
            isCms
              ? `${t("account.settings.twoFaInfo")} ${t("accountLive.twoFa.requiredCms")}`
              : t("account.settings.twoFaInfo")
          }
          status={<StatusText on={twoFactorEnabled} locale={locale} />}
          action={
            twoFactorEnabled ? (
              isCms ? null : (
                <Button variant="danger" size="sm" onClick={() => setTfStep("disable")}>
                  {t("account.settings.disable")}
                </Button>
              )
            ) : hasPassword ? (
              <Button size="sm" onClick={() => setTfStep("password")}>
                {t("account.settings.enable")}
              </Button>
            ) : null
          }
        />
        <SecurityRow
          stacked={compact}
          tone="gold"
          icon={<KeyRound size={20} strokeWidth={1.5} aria-hidden="true" />}
          title={t("account.settings.pin")}
          info={hasPassword ? t("accountLive.pin.info") : t("accountLive.pin.noPassword")}
          status={<StatusText on={hasPin} locale={locale} />}
          action={
            hasPassword ? (
              <Button
                variant={hasPin ? "secondary" : "primary"}
                size="sm"
                onClick={() => setPinOpen(true)}
              >
                {hasPin ? t("accountLive.pin.change") : t("accountLive.pin.create")}
              </Button>
            ) : null
          }
        />
      </ul>

      {compact ? null : (
        <>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="t-h3">{t("account.settings.sessions")}</h3>
              <p className="text-[13px] leading-5 text-fog">{t("account.settings.sessionsNote")}</p>
            </div>
            {others.length > 0 ? (
              <Button
                variant="danger"
                size="sm"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await revokeOtherSessionsAction(locale);
                    toast(
                      res.ok
                        ? { tone: "success", title: t("accountLive.sessions.revokedOthers") }
                        : { tone: "error", title: tr(res) },
                    );
                  })
                }
              >
                {t("accountLive.sessions.revokeOthers")}
              </Button>
            ) : null}
          </div>
          <ul className="mt-3 flex flex-col gap-2">
            {sessions.map((session) => {
              const device = describeUserAgent(session.userAgent);
              const Icon = device.mobile ? Smartphone : Monitor;
              return (
                <li
                  key={session.id}
                  className={cx(
                    "flex items-center gap-3 border p-3",
                    session.current ? "border-success/40 bg-success-tint/40" : "border-steel",
                  )}
                >
                  <IconTile tone={session.current ? "success" : device.mobile ? "pink" : "info"}>
                    <Icon size={20} strokeWidth={1.5} />
                  </IconTile>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium">
                      {device.label ? (
                        <MetaRow gap="sm">
                          {device.label.split(" · ").map((part) => (
                            <span key={part}>{part}</span>
                          ))}
                        </MetaRow>
                      ) : (
                        t("accountLive.sessions.unknownDevice")
                      )}
                      {session.current ? (
                        <StateChip tone="success">{t("account.settings.thisDevice")}</StateChip>
                      ) : null}
                    </p>
                    <p className="text-[13px] leading-5 text-fog">
                      {t("account.settings.lastActive", {
                        when: formatDateTimeShortWib(session.updatedAt, locale),
                      })}
                    </p>
                  </div>
                  {session.current ? null : (
                    <Button
                      className="shrink-0"
                      variant="danger"
                      size="sm"
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await revokeSessionAction(locale, session.id);
                          toast(
                            res.ok
                              ? { tone: "success", title: t("account.settings.revoked") }
                              : { tone: "error", title: tr(res) },
                          );
                        })
                      }
                    >
                      {t("account.settings.revoke")}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          {others.length === 0 ? (
            <p className="mt-3 text-[13px] leading-5 text-fog">{t("accountLive.sessions.none")}</p>
          ) : null}
        </>
      )}

      {/* ----- Ganti password */}
      <Dialog
        open={pwOpen}
        onClose={() => {
          setPwOpen(false);
          setPwError(null);
        }}
        title={t("accountLive.password.title")}
        description={t("accountLive.password.note")}
        closeLabel={t("common.close")}
      >
        <form
          className="mt-4 flex flex-col gap-4"
          noValidate
          action={(form) =>
            startTransition(async () => {
              const res = await changePasswordAction(locale, form);
              if (!res.ok) {
                setPwError({ field: res.field, text: tr(res) });
                return;
              }
              setPwOpen(false);
              setPwError(null);
              toast({ tone: "success", title: t("accountLive.password.changed") });
            })
          }
        >
          {pwError && !pwError.field ? <Alert>{pwError.text}</Alert> : null}
          <PasswordField
            locale={locale}
            label={t("accountLive.password.current")}
            name="current"
            autoComplete="current-password"
            required
            error={pwError?.field === "current" ? pwError.text : undefined}
          />
          <PasswordField
            locale={locale}
            label={t("accountLive.password.next")}
            name="next"
            autoComplete="new-password"
            required
            error={pwError?.field === "next" ? pwError.text : undefined}
          />
          <PasswordField
            locale={locale}
            label={t("accountLive.password.confirm")}
            name="confirm"
            autoComplete="new-password"
            required
            error={pwError?.field === "confirm" ? pwError.text : undefined}
          />
          <div className="flex justify-end">
            <Button type="submit" loading={pending} loadingLabel={t("common.processing")}>
              {t("accountLive.password.save")}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* ----- PIN transaksi */}
      <Dialog
        open={pinOpen}
        onClose={() => {
          setPinOpen(false);
          setPinError(null);
        }}
        title={hasPin ? t("accountLive.pin.changeTitle") : t("accountLive.pin.createTitle")}
        description={t("accountLive.pin.note")}
        closeLabel={t("common.close")}
      >
        <form
          className="mt-4 flex flex-col gap-4"
          noValidate
          action={(form) =>
            startTransition(async () => {
              const res = await setPinAction(locale, form);
              if (!res.ok) {
                setPinError({ field: res.field, text: tr(res) });
                return;
              }
              setPinOpen(false);
              setPinError(null);
              toast({ tone: "success", title: t("accountLive.pin.saved") });
            })
          }
        >
          {pinError && !pinError.field ? <Alert>{pinError.text}</Alert> : null}
          <PasswordField
            locale={locale}
            label={t("accountLive.pin.password")}
            name="password"
            autoComplete="current-password"
            required
            error={pinError?.field === "password" ? pinError.text : undefined}
          />
          <TextField
            label={t("checkout.pin.new")}
            name="pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            required
            className="t-mono tracking-[0.3em]"
            error={pinError?.field === "pin" ? pinError.text : undefined}
          />
          <TextField
            label={t("checkout.pin.confirm")}
            name="confirm"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            required
            className="t-mono tracking-[0.3em]"
            error={pinError?.field === "confirm" ? pinError.text : undefined}
          />
          <div className="flex justify-end">
            <Button type="submit" loading={pending} loadingLabel={t("common.processing")}>
              {t("accountLive.pin.save")}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* ----- 2FA: konfirmasi password (aktifkan / nonaktifkan) */}
      <Dialog
        open={tfStep === "password" || tfStep === "disable"}
        onClose={closeTf}
        title={
          tfStep === "disable"
            ? t("accountLive.twoFa.disableTitle")
            : t("accountLive.twoFa.passwordTitle")
        }
        description={
          tfStep === "disable"
            ? t("accountLive.twoFa.disableIntro")
            : t("accountLive.twoFa.passwordIntro")
        }
        closeLabel={t("common.close")}
      >
        <form
          key={tfStep}
          className="mt-4 flex flex-col gap-4"
          noValidate
          action={(form) =>
            startTransition(async () => {
              const password = String(form.get("password") ?? "");
              if (tfStep === "disable") {
                const res = await disableTwoFactorAction(locale, password);
                if (!res.ok) {
                  setTfError(tr(res));
                  return;
                }
                closeTf();
                toast({ tone: "info", title: t("account.twoFa.disabled") });
                return;
              }
              const res = await startTwoFactorAction(locale, password);
              if (!res.ok) {
                setTfError(t(res.error as MessageKey, res.vars));
                return;
              }
              setTfError("");
              setSetup(res.setup);
              setTfStep("setup");
            })
          }
        >
          {tfError ? <Alert>{tfError}</Alert> : null}
          <PasswordField
            locale={locale}
            label={t("auth.fields.password")}
            name="password"
            autoComplete="current-password"
            required
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              variant={tfStep === "disable" ? "danger" : "primary"}
              loading={pending}
              loadingLabel={t("common.processing")}
            >
              {tfStep === "disable"
                ? t("account.settings.disable")
                : t("accountLive.twoFa.continue")}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* ----- 2FA: QR + kode verifikasi */}
      <Dialog
        open={tfStep === "setup"}
        onClose={closeTf}
        title={t("account.twoFa.title")}
        closeLabel={t("common.close")}
      >
        {setup ? (
          <form
            noValidate
            action={(form) =>
              startTransition(async () => {
                const res = await confirmTwoFactorAction(locale, String(form.get("code") ?? ""));
                if (!res.ok) {
                  setTfError(tr(res));
                  return;
                }
                setTfError("");
                setTfStep("backup");
                toast({ tone: "success", title: t("account.twoFa.enabled") });
              })
            }
          >
            <p className="text-fog">{t("account.twoFa.step1")}</p>
            <div className="mt-4 inline-block bg-bone p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- SVG data URL buatan server */}
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(setup.qrSvg)}`}
                alt={t("accountLive.twoFa.qrLabel")}
                width={168}
                height={168}
              />
            </div>
            <CodeBadge
              code={setup.secret}
              locale={locale}
              label={t("account.twoFa.manual")}
              className="mt-4"
            />
            <p className="mt-5 text-fog">{t("account.twoFa.step2")}</p>
            {tfError ? (
              <div className="mt-3">
                <Alert>{tfError}</Alert>
              </div>
            ) : null}
            <TextField
              label={t("account.twoFa.code")}
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              hint={t("account.twoFa.codeHint")}
              className="font-mono tracking-[0.3em]"
              containerClassName="mt-3 max-w-[240px]"
            />
            <div className="mt-5 flex justify-end">
              <Button type="submit" loading={pending} loadingLabel={t("common.processing")}>
                {t("account.twoFa.verify")}
              </Button>
            </div>
          </form>
        ) : null}
      </Dialog>

      {/* ----- 2FA: kode cadangan (sekali tampil) */}
      <Dialog
        open={tfStep === "backup"}
        onClose={closeTf}
        title={t("accountLive.twoFa.backupTitle")}
        description={t("accountLive.twoFa.backupIntro")}
        closeLabel={t("common.close")}
        footer={<Button onClick={closeTf}>{t("common.close")}</Button>}
      >
        <ul className="mt-4 grid grid-cols-2 gap-2 font-mono text-[14px]">
          {setup?.backupCodes.map((c) => (
            <li key={c} className="border border-steel bg-graphite px-3 py-2">
              {c}
            </li>
          ))}
        </ul>
      </Dialog>
    </div>
  );
}
