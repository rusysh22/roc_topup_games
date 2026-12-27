import type { Metadata } from "next";

import { SecurityPanel } from "@/components/account/security-panel";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { localePath } from "@/lib/routes";
import { db } from "@/server/db";
import { requireUser } from "@/server/user-session";

import { leaveSecurityPromptAction } from "../actions";
import { type AuthPageProps, authTitle, readAuthPage } from "../page-utils";

export async function generateMetadata({ params }: AuthPageProps): Promise<Metadata> {
  const { locale } = await params;
  return { title: authTitle(locale, "secure"), robots: { index: false } };
}

/** Saran PIN & 2FA setelah masuk (D-051). Selalu bisa dilewati. */
export default async function SecurePage(props: AuthPageProps) {
  const { locale, t, next } = await readAuthPage(props);
  const { user } = await requireUser(locale, next || localePath(locale, "/account"));
  const [row, credential] = await Promise.all([
    db.user.findUnique({ where: { id: user.id }, select: { pinHash: true } }),
    db.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
      select: { id: true },
    }),
  ]);
  const hasPin = Boolean(row?.pinHash);
  const done = hasPin && user.twoFactorEnabled;

  return (
    <AuthCard title={t("auth.secure.title")} intro={t("auth.secure.intro")}>
      <SecurityPanel
        compact
        locale={locale}
        twoFactorEnabled={user.twoFactorEnabled}
        hasPassword={credential !== null}
        hasPin={hasPin}
        isCms={false}
        sessions={[]}
      />
      <p className="mt-4 text-[13px] leading-5 text-fog">{t("auth.secure.pinNote")}</p>
      <form action={leaveSecurityPromptAction.bind(null, locale, next)} className="mt-6">
        <Button type="submit" variant={done ? "primary" : "secondary"} className="w-full">
          {done ? t("auth.secure.continue") : t("auth.secure.skip")}
        </Button>
      </form>
    </AuthCard>
  );
}
