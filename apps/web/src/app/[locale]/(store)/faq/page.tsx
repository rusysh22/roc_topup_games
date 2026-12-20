import { notFound } from "next/navigation";

import { HelpView } from "@/components/store/help-view";
import { isLocale } from "@/i18n/config";

export const dynamic = "force-dynamic";

export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <HelpView locale={locale} />;
}
