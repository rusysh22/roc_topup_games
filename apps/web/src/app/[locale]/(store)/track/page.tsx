import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { RecentTransactions } from "@/components/store/recent-transactions";
import { TrackForm } from "@/components/store/track-form";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localizedAlternates } from "@/lib/seo";
import { listRecentTransactions } from "@/server/catalog/recent-transactions";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = createTranslator(locale);
  const title = `${t("trackPage.title")} — ${t("brand.first")} ${t("brand.second")}`;
  const description = t("trackPage.subtitle");
  return {
    title,
    description,
    alternates: localizedAlternates(locale, "/track"),
    openGraph: { title, description, url: `/${locale}/track` },
  };
}

export default async function TrackPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const sp = await searchParams;
  const initialInvoice = typeof sp.invoice === "string" ? sp.invoice : "";
  const recent = await listRecentTransactions(10);

  return (
    <main className="py-12">
      <Container>
        <div
          className={
            recent.length > 0
              ? "grid grid-cols-1 items-start gap-8 min-[961px]:grid-cols-[minmax(0,1fr)_400px]"
              : "mx-auto max-w-lg"
          }
        >
          <div className="max-w-lg">
            <h1 className="t-h1">{t("trackPage.title")}</h1>
            <p className="mt-2 text-[14px] text-fog">{t("trackPage.subtitle")}</p>
            <div className="mt-6">
              <TrackForm locale={locale} initialInvoice={initialInvoice} />
            </div>
            <p className="mt-4 text-[12px] text-fog">{t("trackPage.privacyNote")}</p>
          </div>
          {recent.length > 0 ? <RecentTransactions items={recent} locale={locale} /> : null}
        </div>
      </Container>
    </main>
  );
}
