import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { AccountNav } from "@/components/account/account-nav";
import { DemoNotice } from "@/components/account/parts";
import { Container } from "@/components/layout/container";
import { Tag } from "@/components/ui/tag";
import { DEMO_USER } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatDateWib } from "@/lib/format";
import { accountPreviewEnabled } from "@/lib/preview";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Kerangka `/account` (02 §5, §6.6). Pratinjau DEMO (D-015): data dari `fixtures/account.ts`,
 * belum ada sesi. Production → 404 kecuali `RD_ACCOUNT_PREVIEW=1`. Batch 04 mengganti
 * sumber data dengan sesi Better Auth dan menambah redirect ke halaman masuk.
 */
export default async function AccountLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  if (!accountPreviewEnabled()) notFound();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const user = DEMO_USER;

  return (
    <main>
      <Container className="grid gap-6 py-6 min-[961px]:grid-cols-[240px_1fr] min-[961px]:gap-8 min-[961px]:py-10">
        <aside className="min-w-0">
          <div className="mb-4 flex items-center gap-3 min-[961px]:mb-5">
            <span
              aria-hidden="true"
              className="avatar grid size-11 shrink-0 place-items-center rounded-full bg-graphite text-[15px] font-bold text-volt"
            >
              {user.name.slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="flex flex-wrap items-center gap-2 text-[13px] leading-5 text-fog">
                <Tag tone="volt">{t(`account.tier.${user.tier}`)}</Tag>
                <span className="min-[961px]:hidden">
                  {t("account.memberSince", { date: formatDateWib(user.memberSince, locale) })}
                </span>
              </p>
            </div>
          </div>
          <AccountNav locale={locale} />
          <p className="mt-5 hidden text-[13px] leading-5 text-fog min-[961px]:block">
            {t("account.memberSince", { date: formatDateWib(user.memberSince, locale) })}
          </p>
        </aside>
        <div className="min-w-0">
          <DemoNotice locale={locale} />
          <div className="mt-5">{children}</div>
        </div>
      </Container>
    </main>
  );
}
