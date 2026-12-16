import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { CmsSignInForm } from "@/components/cms/cms-sign-in-form";
import { Logo } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { currentCmsAccess } from "@/server/cms-auth";
import { CMS_SESSION_MAX_HOURS } from "@/lib/auth/cms-session";

import { signInPasswordAction } from "../../(store)/auth/actions";
import { signOutAction } from "../actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Login CMS (Batch 04, 09 §5): email + password → kode 2FA → CMS. Akun tanpa 2FA diarahkan
 * mendaftarkan 2FA dulu; sesi CMS berakhir setelah 12 jam. Tidak ada pintu belakang dev.
 */
export default async function CmsLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const sp = await searchParams;
  const access = await currentCmsAccess();
  if (access.status === "ok") redirect(localePath(locale, "/cms"));
  if (access.status === "needs2fa") {
    redirect(`${localePath(locale, "/account/settings")}?cms2fa=1`);
  }
  const expired = access.status === "expired" || sp.expired === "1";

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-[440px] border border-steel bg-carbon p-6">
        <Logo locale={locale} />
        <h1 className="t-h1 mt-6">{t("cms.login.title")}</h1>
        <p className="mt-2 text-[14px] text-fog">{t("cms.login.intro")}</p>

        {access.status === "noAccess" ? (
          <div className="mt-6 flex flex-col gap-4">
            <p
              role="alert"
              className="border-l-2 border-peach bg-peach-tint px-3 py-2 text-[14px] text-peach"
            >
              {t("cms.login.denied", { email: access.email })}
            </p>
            <form action={signOutAction.bind(null, locale)}>
              <Button type="submit" variant="secondary" block>
                {t("cms.login.switchAccount")}
              </Button>
            </form>
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-4">
            {expired ? (
              <p
                role="status"
                className="border-l-2 border-volt bg-volt-tint px-3 py-2 text-[14px]"
              >
                {t("cms.login.expired", { hours: CMS_SESSION_MAX_HOURS })}
              </p>
            ) : null}
            <CmsSignInForm
              locale={locale}
              action={signInPasswordAction.bind(null, locale, localePath(locale, "/cms"))}
            />
            <p className="text-[13px] leading-5 text-fog">{t("cms.login.twoFaNote")}</p>
          </div>
        )}
      </div>
    </main>
  );
}
