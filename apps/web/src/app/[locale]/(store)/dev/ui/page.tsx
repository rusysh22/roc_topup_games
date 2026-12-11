import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { UiShowcase } from "@/components/dev/ui-showcase";
import { isLocale } from "@/i18n/config";

export const metadata: Metadata = {
  title: "UI kit — Rusydani Diamond",
  robots: { index: false, follow: false },
};

/**
 * /dev/ui — katalog komponen & semua state (12 §BATCH 01). Hanya non-production:
 * build produksi mengembalikan 404 untuk halaman ini.
 */
export default async function DevUiPage({ params }: { params: Promise<{ locale: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return <UiShowcase locale={locale} />;
}
