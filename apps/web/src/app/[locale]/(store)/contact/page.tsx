import { notFound } from "next/navigation";

import { HelpView } from "@/components/store/help-view";
import { isLocale } from "@/i18n/config";

export const dynamic = "force-dynamic";

export default async function ContactPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const sp = await searchParams;
  const invoice = typeof sp.invoice === "string" ? sp.invoice : undefined;
  return <HelpView locale={locale} invoice={invoice} />;
}
