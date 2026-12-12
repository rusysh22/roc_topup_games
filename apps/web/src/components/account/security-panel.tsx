"use client";

import { KeyRound, LockKeyhole, Monitor, ShieldCheck, Smartphone } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { CodeBadge } from "@/components/ui/code-badge";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { DEMO_SESSIONS, DEMO_TOTP_SECRET, DEMO_USER } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeShortWib, formatDateWib } from "@/lib/format";
import { validatePin, type PinError } from "@/lib/pin";

import { DemoActionButton } from "./demo-action";

/**
 * Keamanan akun — ACC-07 (password, 2FA TOTP, sesi aktif) + PIN transaksi (OI-13, usulan).
 * Pratinjau DEMO (D-015): aktivasi hanya mengubah state lokal untuk memperlihatkan alur;
 * implementasi nyata (Better Auth 2FA, hash PIN di server) di Batch 04/07.
 */

/** Pola mirip QR 21×21 dengan 3 penanda sudut — CONTOH visual, tidak bisa dipindai. */
function SampleQr({ label }: { label: string }) {
  const size = 21;
  const finder = (r: number, c: number) => {
    for (const [or, oc] of [
      [0, 0],
      [0, size - 7],
      [size - 7, 0],
    ] as const) {
      const y = r - or;
      const x = c - oc;
      if (y >= 0 && y < 7 && x >= 0 && x < 7) {
        return y === 0 || y === 6 || x === 0 || x === 6 || (y >= 2 && y <= 4 && x >= 2 && x <= 4);
      }
      if (y >= -1 && y <= 7 && x >= -1 && x <= 7) return false;
    }
    return null;
  };
  const cells: boolean[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const f = finder(r, c);
      cells.push(f ?? (r * 7 + c * 13 + r * c) % 5 < 2);
    }
  }
  return (
    <div role="img" aria-label={label} className="inline-block bg-bone p-2.5">
      <div className="grid size-[147px] grid-cols-[repeat(21,1fr)]">
        {cells.map((on, i) => (
          <span key={i} className={on ? "bg-void" : undefined} />
        ))}
      </div>
    </div>
  );
}

function StatusText({ on, locale }: { on: boolean; locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <span className={cx("text-[13px] leading-5 font-medium", on ? "text-volt" : "text-fog")}>
      {on ? t("account.settings.on") : t("account.settings.off")}
    </span>
  );
}

function SecurityRow({
  icon,
  title,
  info,
  status,
  action,
}: {
  icon: ReactNode;
  title: string;
  info: string;
  status?: ReactNode;
  action: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 border-b border-steel py-4 max-[600px]:flex-wrap">
      <span className="grid size-10 shrink-0 place-items-center bg-graphite text-fog">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-3 font-medium">
          {title}
          {status}
        </p>
        <p className="text-[13px] leading-5 text-fog">{info}</p>
      </div>
      <div className="shrink-0 max-[600px]:w-full max-[600px]:pl-[52px]">{action}</div>
    </li>
  );
}

const onlyDigits = (value: string) => value.replace(/\D/g, "").slice(0, 6);

export function SecurityPanel({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const toast = useToast();

  const [twoFaOn, setTwoFaOn] = useState(false);
  const [twoFaOpen, setTwoFaOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState(false);

  const [pinOn, setPinOn] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinError, setPinError] = useState<PinError | null>(null);

  const [sessions, setSessions] = useState([...DEMO_SESSIONS]);

  function closeTwoFa() {
    setTwoFaOpen(false);
    setCode("");
    setCodeError(false);
  }

  function verifyTwoFa() {
    if (!/^\d{6}$/.test(code)) {
      setCodeError(true);
      return;
    }
    setTwoFaOn(true);
    closeTwoFa();
    toast({
      tone: "success",
      title: t("account.twoFa.enabled"),
      description: t("account.demoAction"),
    });
  }

  function closePin() {
    setPinOpen(false);
    setPin("");
    setPinConfirm("");
    setPinError(null);
  }

  function savePin() {
    const error = validatePin(pin, pinConfirm);
    setPinError(error);
    if (error) return;
    setPinOn(true);
    closePin();
    toast({
      tone: "success",
      title: t("account.pinDialog.saved"),
      description: t("account.demoAction"),
    });
  }

  const pinMessage: Record<PinError, string> = {
    format: t("account.pinDialog.errorFormat"),
    weak: t("account.pinDialog.errorWeak"),
    match: t("account.pinDialog.errorMatch"),
  };

  return (
    <div>
      <ul className="border-t border-steel">
        <SecurityRow
          icon={<LockKeyhole size={20} strokeWidth={1.5} aria-hidden="true" />}
          title={t("account.settings.password")}
          info={t("account.settings.passwordInfo", {
            date: formatDateWib(DEMO_USER.passwordChangedAt, locale),
          })}
          action={
            <DemoActionButton locale={locale}>
              {t("account.settings.changePassword")}
            </DemoActionButton>
          }
        />
        <SecurityRow
          icon={<ShieldCheck size={20} strokeWidth={1.5} aria-hidden="true" />}
          title={t("account.settings.twoFa")}
          info={t("account.settings.twoFaInfo")}
          status={<StatusText on={twoFaOn} locale={locale} />}
          action={
            twoFaOn ? (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setTwoFaOn(false);
                  toast({ tone: "info", title: t("account.twoFa.disabled") });
                }}
              >
                {t("account.settings.disable")}
              </Button>
            ) : (
              <Button size="sm" onClick={() => setTwoFaOpen(true)}>
                {t("account.settings.enable")}
              </Button>
            )
          }
        />
        <SecurityRow
          icon={<KeyRound size={20} strokeWidth={1.5} aria-hidden="true" />}
          title={t("account.settings.pin")}
          info={t("account.settings.pinInfo")}
          status={<StatusText on={pinOn} locale={locale} />}
          action={
            <Button
              variant={pinOn ? "secondary" : "primary"}
              size="sm"
              onClick={() => setPinOpen(true)}
            >
              {pinOn ? t("account.settings.changePin") : t("account.settings.setPin")}
            </Button>
          }
        />
      </ul>

      <h3 className="t-h3 mt-6">{t("account.settings.sessions")}</h3>
      <p className="text-[13px] leading-5 text-fog">{t("account.settings.sessionsNote")}</p>
      <ul className="mt-3 border-t border-steel">
        {sessions.map((session) => {
          const Icon = session.device.includes("Windows") ? Monitor : Smartphone;
          return (
            <li key={session.id} className="flex items-center gap-3 border-b border-steel py-3">
              <Icon size={20} strokeWidth={1.5} className="shrink-0 text-fog" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-3 font-medium">
                  {session.device}
                  {session.current ? (
                    <span className="text-[13px] leading-5 text-volt">
                      {t("account.settings.thisDevice")}
                    </span>
                  ) : null}
                </p>
                <p className="text-[13px] leading-5 text-fog">
                  {session.location} ·{" "}
                  {t("account.settings.lastActive", {
                    when: formatDateTimeShortWib(session.lastActive, locale),
                  })}
                </p>
              </div>
              {session.current ? null : (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setSessions((list) => list.filter((s) => s.id !== session.id));
                    toast({ tone: "success", title: t("account.settings.revoked") });
                  }}
                >
                  {t("account.settings.revoke")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      <Dialog
        open={twoFaOpen}
        onClose={closeTwoFa}
        title={t("account.twoFa.title")}
        closeLabel={t("common.close")}
        footer={
          <>
            <Button variant="secondary" onClick={closeTwoFa}>
              {t("common.close")}
            </Button>
            <Button onClick={verifyTwoFa}>{t("account.twoFa.verify")}</Button>
          </>
        }
      >
        <p className="text-fog">{t("account.twoFa.step1")}</p>
        <div className="mt-4">
          <SampleQr label={t("account.twoFa.qrLabel")} />
        </div>
        <CodeBadge
          code={DEMO_TOTP_SECRET}
          locale={locale}
          label={t("account.twoFa.manual")}
          className="mt-4"
        />
        <p className="mt-5 text-fog">{t("account.twoFa.step2")}</p>
        <TextField
          label={t("account.twoFa.code")}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => {
            setCode(onlyDigits(e.target.value));
            setCodeError(false);
          }}
          hint={codeError ? undefined : t("account.twoFa.codeHint")}
          error={codeError ? t("account.twoFa.codeError") : undefined}
          className="font-mono tracking-[0.3em]"
          containerClassName="mt-3 max-w-[240px]"
        />
      </Dialog>

      <Dialog
        open={pinOpen}
        onClose={closePin}
        title={t("account.pinDialog.title")}
        description={t("account.settings.pinInfo")}
        closeLabel={t("common.close")}
        footer={
          <>
            <Button variant="secondary" onClick={closePin}>
              {t("common.close")}
            </Button>
            <Button onClick={savePin}>{t("account.pinDialog.save")}</Button>
          </>
        }
      >
        <div className="mt-4 grid gap-4 min-[481px]:grid-cols-2">
          <TextField
            label={t("account.pinDialog.pin")}
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={pin}
            onChange={(e) => {
              setPin(onlyDigits(e.target.value));
              setPinError(null);
            }}
            error={pinError && pinError !== "match" ? pinMessage[pinError] : undefined}
            className="font-mono tracking-[0.3em]"
          />
          <TextField
            label={t("account.pinDialog.confirm")}
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={pinConfirm}
            onChange={(e) => {
              setPinConfirm(onlyDigits(e.target.value));
              setPinError(null);
            }}
            error={pinError === "match" ? pinMessage.match : undefined}
            className="font-mono tracking-[0.3em]"
          />
        </div>
        {pinError ? null : (
          <p className="mt-2 text-[13px] leading-5 text-fog">{t("account.pinDialog.hint")}</p>
        )}
      </Dialog>
    </div>
  );
}
