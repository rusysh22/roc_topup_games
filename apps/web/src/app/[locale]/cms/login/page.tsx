import { LogIn } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Logo } from "@/components/layout/site-header";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { db } from "@/server/db";
import { devLoginEnabled } from "@/server/session";

import { devSignInAction } from "../actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Login CMS sementara (Batch 02). Dev: daftar pengguna seed, satu klik masuk.
 * Production: pesan jujur "belum tersedia" — tidak ada pintu belakang.
 */
export default async function CmsLoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const enabled = devLoginEnabled();
  const users = enabled
    ? await db.cmsUser.findMany({
        where: { active: true },
        orderBy: [{ role: "asc" }, { name: "asc" }],
      })
    : [];

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-[440px] border border-steel bg-carbon p-6">
        <Logo locale={locale} />
        <h1 className="t-h1 mt-6">
          {enabled ? t("cms.login.title") : t("cms.login.unavailableTitle")}
        </h1>
        <p className="mt-2 text-[14px] text-fog">
          {enabled ? t("cms.login.devIntro") : t("cms.login.unavailableMessage")}
        </p>
        {enabled ? (
          users.length === 0 ? (
            <p className="mt-6 border-l-2 border-peach bg-peach-tint px-3 py-2 text-[14px] text-peach">
              {t("cms.login.noUsers")}
            </p>
          ) : (
            <ul className="mt-6 flex flex-col gap-2">
              {users.map((u) => (
                <li key={u.id}>
                  <form action={devSignInAction.bind(null, locale, u.id)}>
                    <button
                      type="submit"
                      className="flex w-full items-center gap-3 border border-steel px-4 py-3 text-left transition-colors hover:border-volt"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">
                          {t("cms.login.signInAs", { name: u.name })}
                        </span>
                        <span className="block truncate text-[12px] text-fog">{u.email}</span>
                      </span>
                      <CodeLabel domain="cmsRole" code={u.role} locale={locale} />
                      <LogIn size={18} strokeWidth={1.5} className="text-fog" aria-hidden="true" />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>
    </main>
  );
}
