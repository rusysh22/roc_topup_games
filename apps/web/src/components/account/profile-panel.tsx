"use client";

import { AtSign, Mail, Pencil, Phone, UserRound } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";

import { updateProfileAction } from "@/app/[locale]/(store)/account/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { InfoTip } from "@/components/ui/info-tip";
import { PhoneField } from "@/components/ui/phone-field";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { createTranslator, type MessageKey } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { groupPhone } from "@/lib/phone-input";

import { IconTile, StateChip, type Tone } from "./parts";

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

  const rows: {
    label: string;
    value: string;
    empty?: boolean;
    extra: ReactNode;
    icon: ReactNode;
    tone: Tone;
  }[] = [
    {
      label: t("account.settings.name"),
      value: name,
      extra: null,
      icon: <UserRound size={20} strokeWidth={1.75} />,
      tone: "volt",
    },
    {
      label: t("auth.fields.username"),
      value: username ? `@${username}` : t("accountLive.profile.usernameEmpty"),
      empty: !username,
      extra: username ? null : (
        <InfoTip label={t("auth.fields.username")}>{t("accountLive.profile.usernameTip")}</InfoTip>
      ),
      icon: <AtSign size={20} strokeWidth={1.75} />,
      tone: "teal",
    },
    {
      label: t("account.settings.email"),
      value: email,
      extra: emailVerified ? (
        <StateChip tone="success">{t("account.settings.verified")}</StateChip>
      ) : (
        <StateChip tone="peach">{t("accountLive.profile.unverified")}</StateChip>
      ),
      icon: <Mail size={20} strokeWidth={1.75} />,
      tone: "info",
    },
    {
      label: t("account.settings.whatsapp"),
      value: phone
        ? `+62 ${groupPhone(phone.slice(2), "62")}`
        : t("accountLive.profile.phoneEmpty"),
      empty: !phone,
      extra: null,
      icon: <Phone size={20} strokeWidth={1.75} />,
      tone: "success",
    },
  ];

  return (
    <>
      {/* Feedback R11: cukup ikon pensil (nama aksesibel + tooltip tetap "Ubah profil"). */}
      <div className="-mt-12 mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("accountLive.profile.edit")}
          title={t("accountLive.profile.edit")}
          data-testid="profile-edit"
          className="chamfer-btn grid size-10 place-items-center border border-volt/60 bg-volt-tint text-volt transition-colors hover:bg-volt hover:text-volt-ink focus-visible:bg-volt focus-visible:text-volt-ink"
        >
          <Pencil size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-2.5 max-[720px]:grid-cols-1">
        {rows.map((row) => (
          <div
            key={row.label}
            className="relative min-h-[70px] min-w-0 border border-steel bg-graphite/40 py-3 pr-3 pl-[68px] max-[600px]:pl-[64px]"
          >
            <dt className="text-[12px] leading-5 text-fog">
              <IconTile tone={row.tone} className="absolute top-3 left-3">
                {row.icon}
              </IconTile>
              {row.label}
            </dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 [overflow-wrap:anywhere]">
              <span className={row.empty ? "font-medium text-fog" : "font-semibold"}>
                {row.value}
              </span>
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
          <PhoneField
            label={t("accountLive.profile.phone")}
            name="phone"
            placeholder={t("accountLive.profile.phonePlaceholder")}
            defaultValue={phone ? phone.slice(2) : ""}
            hint={t("accountLive.profile.phoneHint")}
            error={error?.field === "phone" ? error.text : undefined}
            withCountry={false}
            ccLabel={t("checkout.contact.countryCode")}
            locale={locale}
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
