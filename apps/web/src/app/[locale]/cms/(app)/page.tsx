import Link from "next/link";
import { notFound } from "next/navigation";

import { visibleModules } from "@/components/layout/modules";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";
import { requireActor } from "@/server/cms-auth";
import { can } from "@/server/policy";

const ACCENT = {
  volt: "group-hover:text-volt",
  peach: "group-hover:text-peach",
  bone: "group-hover:text-bone",
} as const;

/** Beranda modul — 09 §1: grid ikon modul persegi, hanya modul yang diizinkan peran. */
export default async function CmsHome({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const actor = await requireActor(locale);
  const modules = visibleModules((p) => can(actor.role, p));

  return (
    <main className="mx-auto max-w-[960px] px-6 py-10 max-[600px]:px-3">
      <h1 className="t-h1">{t("cms.greeting", { name: actor.name })}</h1>
      <p className="mt-1 text-[14px] text-fog">{t("cms.homeIntro")}</p>
      <ul className="mt-8 grid grid-cols-4 gap-3 max-[760px]:grid-cols-3 max-[480px]:grid-cols-2">
        {modules.map((m) => {
          const Icon = m.icon;
          return (
            <li key={m.id}>
              <Link
                href={localePath(locale, m.href)}
                className="group flex aspect-square flex-col items-center justify-center gap-3 border border-steel bg-carbon p-4 text-center transition-colors duration-[140ms] hover:border-bone"
              >
                <Icon
                  size={32}
                  strokeWidth={1.25}
                  className={cx("text-fog transition-colors", ACCENT[m.accent])}
                  aria-hidden="true"
                />
                <span className="font-semibold">{t(`cms.modules.${m.id}.label`)}</span>
                <span className="text-[12px] leading-4 text-fog">
                  {t(`cms.modules.${m.id}.hint`)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
