import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { LiveChat } from "@/components/layout/live-chat";
import { PageBeacon } from "@/components/layout/page-beacon";
import { SiteFooter } from "@/components/layout/site-footer";
import { SeasonalEffect } from "@/components/layout/seasonal-effect";
import { SiteHeader } from "@/components/layout/site-header";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { resolveLiveChat } from "@/lib/livechat";
import { getActiveStoreEffect } from "@/server/settings";

/** Kerangka storefront (05 §2 `[locale]/(store)`): skip link WCAG, header sticky, konten, footer. */
export default async function StoreLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const liveChat = resolveLiveChat(process.env);
  const effect = await getActiveStoreEffect();

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-volt focus:px-3 focus:py-2 focus:text-[13px] focus:font-semibold focus:text-volt-ink"
      >
        {t("common.skipToContent")}
      </a>
      <SiteHeader locale={locale} />
      <div id="main-content" className="flex-1">
        {children}
      </div>
      <SiteFooter locale={locale} />
      {liveChat ? <LiveChat config={liveChat} locale={locale} /> : null}
      <SeasonalEffect effect={effect} />
      <PageBeacon />
    </div>
  );
}
