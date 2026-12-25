import { ChevronDown, Mail, MessageSquare, Clock } from "lucide-react";

import { Container } from "@/components/layout/container";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { getStoreContentConfig, listPublicFaqs } from "@/server/content/service";

export async function HelpView({ locale, invoice }: { locale: Locale; invoice?: string }) {
  const t = createTranslator(locale);
  const [faqs, content] = await Promise.all([listPublicFaqs(), getStoreContentConfig()]);
  const hours =
    locale !== "id"
      ? content.contactCs.hoursEn || content.contactCs.hoursId
      : content.contactCs.hoursId;

  return (
    <main className="py-10">
      <Container>
        <div className="max-w-3xl">
          <h1 className="t-h1">{t("helpPage.title")}</h1>
          <p className="mt-2 text-[14px] text-fog">{t("helpPage.subtitle")}</p>

          {invoice ? (
            <div className="mt-5 border border-volt bg-graphite px-4 py-3 text-[13px]">
              {t("account.orders.invoice")}: <b className="font-mono text-volt">{invoice}</b>
            </div>
          ) : null}

          <section aria-labelledby="faq-heading" className="mt-8">
            <h2 id="faq-heading" className="t-h2 mb-4">
              {t("helpPage.faqTitle")}
            </h2>
            {faqs.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title={t("helpPage.faqEmpty")}
                description={t("helpPage.subtitle")}
              />
            ) : (
              <div className="border-t border-steel">
                {faqs.map((faq, idx) => {
                  const q = locale !== "id" && faq.questionEn ? faq.questionEn : faq.questionId;
                  const a = locale !== "id" && faq.answerEn ? faq.answerEn : faq.answerId;
                  return (
                    <details key={faq.id} open={idx === 0} className="group border-b border-steel">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold transition-colors hover:text-volt">
                        <span>{q}</span>
                        <ChevronDown
                          size={18}
                          className="shrink-0 text-fog transition-transform duration-[220ms] group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <div className="space-y-2 pb-4 text-[14px] leading-6 text-fog">
                        {a
                          .split(/\n+/)
                          .filter(Boolean)
                          .map((line, i) => (
                            <p key={i}>{line}</p>
                          ))}
                      </div>
                    </details>
                  );
                })}
              </div>
            )}
          </section>

          <section
            aria-labelledby="cs-heading"
            className="mt-10 border border-steel bg-graphite p-5"
          >
            <h2 id="cs-heading" className="t-h2">
              {t("helpPage.contactTitle")}
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-3">
              {content.contactCs.whatsapp ? (
                <div>
                  <dt className="flex items-center gap-1.5 text-[12px] text-fog">
                    <MessageSquare size={14} className="text-volt" aria-hidden="true" />
                    {t("helpPage.contactWhatsapp")}
                  </dt>
                  <dd className="mt-1 font-mono text-[14px] font-semibold">
                    {content.contactCs.whatsapp}
                  </dd>
                </div>
              ) : null}
              {content.contactCs.email ? (
                <div>
                  <dt className="flex items-center gap-1.5 text-[12px] text-fog">
                    <Mail size={14} className="text-volt" aria-hidden="true" />
                    {t("helpPage.contactEmail")}
                  </dt>
                  <dd className="mt-1 text-[14px] font-semibold break-all">
                    {content.contactCs.email}
                  </dd>
                </div>
              ) : null}
              {hours ? (
                <div>
                  <dt className="flex items-center gap-1.5 text-[12px] text-fog">
                    <Clock size={14} className="text-volt" aria-hidden="true" />
                    {t("helpPage.contactHours")}
                  </dt>
                  <dd className="mt-1 text-[14px] text-bone">{hours}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        </div>
      </Container>
    </main>
  );
}
