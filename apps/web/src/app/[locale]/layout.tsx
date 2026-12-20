import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

// Font self-host (07 §4, D-003): tanpa request ke server font luar.
import "@fontsource-variable/lexend/wght.css";
import "@fontsource/jetbrains-mono/500.css";

import { ToastProvider } from "@/components/ui/toast";
import { createTranslator } from "@/i18n";
import { LOCALES, isLocale } from "@/i18n/config";
import { localizedAlternates, siteBaseUrl } from "@/lib/seo";
import "@/styles/globals.css";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: "#0a0b0a", // design-allow: meta theme-color butuh nilai literal (= --void)
  colorScheme: "dark",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = createTranslator(locale);
  const title = t("meta.title");
  const description = t("meta.description");
  return {
    metadataBase: new URL(siteBaseUrl()),
    title,
    description,
    alternates: localizedAlternates(locale),
    openGraph: {
      type: "website",
      siteName: "Rusydani Diamond",
      locale: locale === "en" ? "en_US" : "id_ID",
      title,
      description,
      url: `/${locale}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

/**
 * ROOT layout aplikasi — 02_PRD §6.10 I18N-01, D-011.
 *
 * Sengaja berada di `app/[locale]/` (bukan `app/layout.tsx`) supaya `<html lang>` selalu
 * mengikuti segmen URL. Pindah bahasa = pindah root layout = muat ulang penuh, jadi
 * `lang`, metadata, dan seluruh teks pasti ikut berganti. Locale tidak dikenal → 404.
 */
export default async function LocaleRootLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <html lang={locale}>
      <body>
        <ToastProvider locale={locale}>{children}</ToastProvider>
      </body>
    </html>
  );
}
