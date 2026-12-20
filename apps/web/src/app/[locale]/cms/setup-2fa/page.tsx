import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { TotpSetup } from "@/components/cms/totp-setup";
import { Logo } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { currentCmsAccess } from "@/server/cms-auth";
import { readPendingTotp } from "@/server/two-factor-setup";
import { currentSession } from "@/server/user-session";

import { signOutAction } from "../actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Pendaftaran 2FA pertama kali untuk CMS (09 §5). Dari login CMS rahasia TOTP sudah dibuat,
 * jadi QR + kunci manual + tautan "buka di aplikasi" langsung tampil. Halaman ini sengaja di
 * luar layout `(app)` (yang mewajibkan 2FA aktif).
 */
export default async function CmsSetupTwoFactorPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const access = await currentCmsAccess();
  if (access.status === "signedOut") redirect(localePath(locale, "/cms/login"));
  if (access.status === "noAccess") redirect(`${localePath(locale, "/cms/login")}?denied=1`);
  const session = await currentSession();
  if (!session) redirect(localePath(locale, "/cms/login"));
  const enabled = session.user.twoFactorEnabled;
  const setup = enabled ? null : await readPendingTotp(session.user);

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-[560px] border border-steel bg-carbon p-6 max-[600px]:p-4">
        <Logo locale={locale} />
        <h1 className="t-h1 mt-6">{t("cms.setup2fa.title")}</h1>
        <p className="mt-2 mb-5 text-[14px] text-fog">
          {t("cms.setup2fa.intro", { email: session.user.email })}
        </p>
        <TotpSetup locale={locale} email={session.user.email} setup={setup} enabled={enabled} />
        <form action={signOutAction.bind(null, locale)} className="mt-6 border-t border-steel pt-4">
          <Button type="submit" variant="ghost" size="sm">
            {t("cms.login.switchAccount")}
          </Button>
        </form>
      </div>
    </main>
  );
}
