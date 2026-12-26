import { Languages, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { IconTile, Panel, SectionHeader } from "@/components/account/parts";
import { ProfilePanel } from "@/components/account/profile-panel";
import { SecurityPanel } from "@/components/account/security-panel";
import { LanguageCards } from "@/components/layout/language-switcher";
import { InfoTip } from "@/components/ui/info-tip";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { db } from "@/server/db";
import { requireUser } from "@/server/user-session";

/** Pengaturan — profil, keamanan (ACC-07; PIN menunggu OI-14), bahasa, hapus akun (ACC-08). */
export default async function AccountSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const { user, session } = await requireUser(locale, `/${locale}/account/settings`);
  const fromCms = (await searchParams).cms2fa === "1";
  const [sessions, credential, cms, pinRow] = await Promise.all([
    db.session.findMany({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: { id: true, userAgent: true, ipAddress: true, createdAt: true, updatedAt: true },
    }),
    db.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
      select: { id: true },
    }),
    db.cmsUser.findFirst({ where: { userId: user.id, active: true }, select: { id: true } }),
    db.user.findUnique({
      where: { id: user.id },
      select: { pinHash: true, displayUsername: true, username: true },
    }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader as="h1" title={t("account.settings.title")} />

      {/* CMS mewajibkan 2FA (09 §5): pengguna CMS tanpa 2FA diarahkan ke sini dari CMS. */}
      {cms && !user.twoFactorEnabled ? (
        <p
          role="alert"
          className="border-l-2 border-peach bg-peach-tint px-3 py-2 text-[14px] text-peach"
        >
          {t("accountLive.twoFa.cmsRequired")}
        </p>
      ) : cms && fromCms ? (
        <p
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-volt bg-volt-tint px-3 py-2 text-[14px]"
        >
          {t("accountLive.twoFa.cmsReady")}
          <Link
            href={localePath(locale, "/cms")}
            className="font-semibold text-volt underline-offset-4 hover:underline"
          >
            {t("accountLive.twoFa.openCms")}
          </Link>
        </p>
      ) : null}

      <Panel labelledBy="set-profile">
        <SectionHeader id="set-profile" title={t("account.settings.profile")} />
        <ProfilePanel
          locale={locale}
          name={user.name}
          email={user.email}
          emailVerified={user.emailVerified}
          phone={user.phone}
          username={pinRow?.displayUsername || pinRow?.username || ""}
        />
      </Panel>

      <Panel labelledBy="set-security">
        <SectionHeader id="set-security" title={t("account.settings.security")} />
        <SecurityPanel
          locale={locale}
          twoFactorEnabled={user.twoFactorEnabled}
          hasPassword={credential !== null}
          hasPin={Boolean(pinRow?.pinHash)}
          isCms={cms !== null}
          sessions={sessions.map((s) => ({ ...s, current: s.id === session.id }))}
        />
      </Panel>

      <Panel labelledBy="set-language">
        <div className="mb-3 flex items-start gap-3">
          <IconTile tone="info">
            <Languages size={20} strokeWidth={1.75} />
          </IconTile>
          <h2 id="set-language" className="t-h3 flex items-center gap-1.5 self-center">
            {t("account.settings.language")}
            <InfoTip label={t("account.settings.language")}>
              {t("account.settings.languageNote")}
            </InfoTip>
          </h2>
        </div>
        <LanguageCards locale={locale} />
      </Panel>

      <Panel labelledBy="set-delete" innerClassName="flex items-start gap-3">
        <IconTile tone="peach">
          <Trash2 size={20} strokeWidth={1.75} />
        </IconTile>
        <div>
          <h2 id="set-delete" className="t-h3">
            {t("account.settings.deleteAccount")}
          </h2>
          <p className="text-[13px] leading-5 text-fog">
            {t("account.settings.deleteNote")} {t("accountLive.deleteSoon")}
          </p>
        </div>
      </Panel>
    </div>
  );
}
