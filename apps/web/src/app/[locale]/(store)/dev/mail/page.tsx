import { Mail } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatDateTimeShortWib } from "@/lib/format";
import { readDevOutbox } from "@/server/mail/transport";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dev mail — Rusydani Diamond",
  robots: { index: false, follow: false },
};

/** /dev/mail — kotak surat transport `dev-outbox` (OTP saat development). 404 di production. */
export default async function DevMailPage({ params }: { params: Promise<{ locale: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const mails = await readDevOutbox();

  return (
    <main>
      <Container className="py-8">
        <h1 className="t-h1">{t("auth.devMail.title")}</h1>
        <p className="mt-2 text-[14px] text-fog">{t("auth.devMail.intro")}</p>
        {mails.length === 0 ? (
          <div className="mt-6">
            <EmptyState icon={Mail} title={t("auth.devMail.empty")} />
          </div>
        ) : (
          <ul className="mt-6 flex flex-col gap-3">
            {mails.map((m) => (
              <li key={m.id} className="border border-steel bg-carbon p-4">
                <p className="font-semibold">{m.subject}</p>
                <p className="mt-1 text-[13px] text-fog">
                  {t("auth.devMail.to")}: {m.to} · {t("auth.devMail.sentAt")}:{" "}
                  {formatDateTimeShortWib(new Date(m.sentAt), locale)}
                </p>
                <pre className="mt-3 font-mono text-[13px] whitespace-pre-wrap text-fog">
                  {m.text}
                </pre>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </main>
  );
}
