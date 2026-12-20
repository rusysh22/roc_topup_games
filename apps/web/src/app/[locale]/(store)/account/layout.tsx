import { headers } from "next/headers";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { AccountNav } from "@/components/account/account-nav";
import { Container } from "@/components/layout/container";
import { Tag } from "@/components/ui/tag";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatDateWib } from "@/lib/format";
import { PATH_HEADER, requestedPathWithin } from "@/lib/auth/safe-next";
import { db } from "@/server/db";
import { requireUser } from "@/server/user-session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Kerangka `/account` (02 §5, §6.6) dari sesi Better Auth (Batch 04, menggantikan pratinjau
 * DEMO D-022). Belum masuk → `/auth/sign-in?next=/{locale}/account`. Halaman anak tetap
 * memanggil `requireUser` sendiri (layout tidak dirender ulang di navigasi klien).
 */
export default async function AccountLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const scope = `/${locale}/account`;
  const here = requestedPathWithin((await headers()).get(PATH_HEADER), scope, scope);
  const { user } = await requireUser(locale, here);
  const dbUser = await db.user.findUnique({ where: { id: user.id }, select: { tier: true } });
  const tier = dbUser?.tier ?? user.tier;

  return (
    <main>
      <Container className="grid gap-6 py-6 min-[961px]:grid-cols-[240px_1fr] min-[961px]:gap-8 min-[961px]:py-10">
        <aside className="min-w-0">
          <div className="mb-4 flex items-center gap-3 min-[961px]:mb-5">
            <span
              aria-hidden="true"
              className="avatar grid size-11 shrink-0 place-items-center rounded-full bg-graphite text-[15px] font-bold text-volt"
            >
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="flex flex-wrap items-center gap-2 text-[13px] leading-5 text-fog">
                <Tag tone="volt">{t(`account.tier.${tier}`)}</Tag>
                <span className="min-[961px]:hidden">
                  {t("account.memberSince", { date: formatDateWib(user.createdAt, locale) })}
                </span>
              </p>
            </div>
          </div>
          <AccountNav locale={locale} />
          <p className="mt-5 hidden text-[13px] leading-5 text-fog min-[961px]:block">
            {t("account.memberSince", { date: formatDateWib(user.createdAt, locale) })}
          </p>
        </aside>
        <div className="min-w-0">{children}</div>
      </Container>
    </main>
  );
}
