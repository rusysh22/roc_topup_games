"use client";

import { useState, useTransition } from "react";

import { updateProfileAction } from "@/app/[locale]/(store)/account/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { createTranslator, type MessageKey } from "@/i18n";
import type { Locale } from "@/i18n/config";

/** Profil: nama, email (tidak bisa diubah di MVP), WhatsApp untuk prefill checkout (CHK-16). */
export function ProfilePanel({
  locale,
  name,
  email,
  emailVerified,
  phone,
  username = "",
}: {
  locale: Locale;
  name: string;
  email: string;
  emailVerified: boolean;
  phone: string;
  /** Username masuk (D-042); kosong = akun lama/Google yang belum memasang. */
  username?: string;
}) {
  const t = createTranslator(locale);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<{ field?: string; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const rows = [
    { label: t("account.settings.name"), value: name, extra: null },
    {
      label: t("auth.fields.username"),
      value: username ? `@${username}` : t("accountLive.profile.usernameEmpty"),
      extra: null,
    },
    {
      label: t("account.settings.email"),
      value: email,
      extra: emailVerified ? (
        <span className="text-[13px] leading-5 text-volt">{t("account.settings.verified")}</span>
      ) : (
        <span className="text-[13px] leading-5 text-peach">
          {t("accountLive.profile.unverified")}
        </span>
      ),
    },
    {
      label: t("account.settings.whatsapp"),
      value: phone ? `+${phone}` : t("accountLive.profile.phoneEmpty"),
      extra: null,
    },
  ];

  return (
    <>
      <div className="-mt-12 mb-4 flex justify-end">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          {t("accountLive.profile.edit")}
        </Button>
      </div>
      <dl className="border-t border-steel">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid gap-1 border-b border-steel py-3 min-[601px]:grid-cols-[160px_1fr]"
          >
            <dt className="text-[13px] leading-6 text-fog">{row.label}</dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-x-3 break-all">
              {row.value}
              {row.extra}
            </dd>
          </div>
        ))}
      </dl>

      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          setError(null);
        }}
        title={t("accountLive.profile.title")}
        closeLabel={t("common.close")}
      >
        <form
          className="mt-4 flex flex-col gap-4"
          noValidate
          action={(form) =>
            startTransition(async () => {
              const res = await updateProfileAction(locale, form);
              if (!res.ok) {
                setError({ field: res.field, text: t(res.error as MessageKey, res.vars) });
                return;
              }
              setOpen(false);
              setError(null);
              toast({ tone: "success", title: t("accountLive.profile.saved") });
            })
          }
        >
          <TextField
            label={t("account.settings.name")}
            name="name"
            defaultValue={name}
            autoComplete="nickname"
            maxLength={60}
            required
            error={error?.field === "name" ? error.text : undefined}
          />
          <TextField
            label={t("auth.fields.username")}
            name="username"
            defaultValue={username}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={21}
            placeholder={t("auth.fields.usernamePlaceholder")}
            hint={t("auth.fields.usernameHint")}
            leading={<span className="pl-3.5 text-[15px] font-semibold text-fog">@</span>}
            error={error?.field === "username" ? error.text : undefined}
          />
          <TextField
            label={t("accountLive.profile.phone")}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={t("accountLive.profile.phonePlaceholder")}
            defaultValue={phone ? `0${phone.slice(2)}` : ""}
            hint={t("accountLive.profile.phoneHint")}
            error={error?.field === "phone" ? error.text : undefined}
          />
          <div className="flex justify-end">
            <Button type="submit" loading={pending} loadingLabel={t("common.processing")}>
              {t("accountLive.profile.save")}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
