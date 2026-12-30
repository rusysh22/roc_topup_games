import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

// Font self-host (07 §4, D-003): tanpa request ke server font luar.
// Browser hanya mengunduh font yang dipakai halaman (pilihan Owner, D-067).
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/lexend/wght.css";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "@fontsource/jetbrains-mono/500.css";
// Bendera negara (flag-icons, MIT): nomor WhatsApp & pemilih region.
import "flag-icons/css/flag-icons.min.css";

import { KeyboardFocus } from "@/components/layout/keyboard-focus";
import { ToastProvider } from "@/components/ui/toast";
import { createTranslator } from "@/i18n";
import { LOCALES, OG_LOCALE, isLocale } from "@/i18n/config";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import { localizedAlternates, siteBaseUrl } from "@/lib/seo";
import { getStoreFont } from "@/server/settings";
import "@/styles/globals.css";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: "#000000", // design-allow: meta theme-color butuh nilai literal (= --void)
  colorScheme: "dark",
  // Konten boleh sampai tepi layar (dipakai env(safe-area-inset-*)); keyboard & toolbar
  // bawah Chrome terbaru mengubah tinggi viewport sehingga elemen bawah tidak tertutup.
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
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
      siteName: "Maple TopUp",
      locale: OG_LOCALE[locale],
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
  const font = await getStoreFont();

  return (
    // `data-theme` dipasang skrip sebelum hidrasi (cookie `rd_theme`), jadi atributnya boleh beda.
    <html lang={locale} data-font={font} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <KeyboardFocus />
        <ToastProvider locale={locale}>{children}</ToastProvider>
      </body>
    </html>
  );
}
