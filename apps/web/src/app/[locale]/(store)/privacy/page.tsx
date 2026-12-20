import { notFound } from "next/navigation";

import { StaticPageView } from "@/components/store/static-page-view";
import { isLocale } from "@/i18n/config";

export const dynamic = "force-dynamic";

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <StaticPageView slug="privacy" locale={locale} />;
}
