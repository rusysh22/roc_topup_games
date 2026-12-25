import { Mail, MessageCircle, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import type { PayMethod } from "@/lib/checkout/totals";
import { localePath } from "@/lib/routes";
import { listPaymentMethods } from "@/server/checkout/payment-methods";
import { getStoreContentConfig } from "@/server/content/service";

import { Container } from "./container";
import { PayLogo } from "@/components/store/pay-logo";
import { Marquee } from "@/components/ui/marquee";

/** Nomor WA CMS (62…/08…) → tautan wa.me; kosong bila tidak valid. */
function waLink(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^0/, "62");
  return digits.length >= 9 ? `https://wa.me/${digits}` : "";
}

/** Satu ubin kanal bayar: logo CMS bila ada, jika tidak nama metode. */
function PayTile({ method, locale }: { method: PayMethod; locale: Locale }) {
  const name = method.name[contentLocale(locale)] || method.name.id;
  return <PayLogo name={name} logoUrl={method.logoUrl} size="md" />;
}

/**
 * Footer storefront (redesain atas feedback klien): pita kanal pembayaran yang bergeser
 * (marquee, berhenti saat hover; diam bila reduced motion), kolom merek + kontak CS, tiga kolom
 * tautan, dan baris hak cipta. Kanal & kontak dibaca dari CMS. Ruang bawah 96px di mobile agar
 * tidak tertutup MobileCheckoutBar (Batch 03).
 */
export async function SiteFooter({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const [content, methods] = await Promise.all([
    getStoreContentConfig().catch(() => null),
    listPaymentMethods().catch(() => [] as PayMethod[]),
  ]);
  const note =
    (locale !== "id" ? content?.footer.noteEn || content?.footer.noteId : content?.footer.noteId) ||
    t("footer.note");
  const wa = waLink(content?.contactCs.whatsapp ?? "");
  const email = content?.contactCs.email ?? "";
  const hours =
    (locale !== "id"
      ? content?.contactCs.hoursEn || content?.contactCs.hoursId
      : content?.contactCs.hoursId) ?? "";

  const columns = [
    {
      title: t("footer.colProducts"),
      links: [
        { href: "games", label: t("footer.games") },
        { href: "price-list", label: t("footer.priceList") },
        { href: "promo", label: t("footer.promo") },
        { href: "articles", label: t("footer.articles") },
      ],
    },
    {
      title: t("footer.colHelp"),
      links: [
        { href: "track", label: t("footer.track") },
        { href: "help", label: t("footer.faq") },
        { href: "contact", label: t("footer.contact") },
      ],
    },
    {
      title: t("footer.colCompany"),
      links: [
        { href: "page/about", label: t("footer.about") },
        { href: "page/terms", label: t("footer.terms") },
        { href: "page/privacy", label: t("footer.privacy") },
      ],
    },
  ];

  // Saldo akun bukan kanal pembayaran publik → tidak dipajang.
  const channels = methods.filter((m) => m.group !== "BALANCE");

  return (
    <footer className="mt-16 border-t border-steel bg-carbon pb-24 min-[601px]:pb-0">
      {channels.length > 0 ? (
        <section aria-labelledby="pay-title" className="border-b border-steel py-6">
          <Container className="mb-3.5 flex items-center gap-2">
            <ShieldCheck size={16} strokeWidth={1.75} className="text-volt" aria-hidden="true" />
            <h2 id="pay-title" className="t-micro text-fog">
              {t("footer.payTitle")}
            </h2>
          </Container>
          <Marquee
            minItems={28}
            secondsPerItem={2.4}
            label={t("footer.payTitle")}
            itemClassName="mr-2.5"
            testId="pay-marquee"
            items={channels.map((m) => ({
              key: m.code,
              node: <PayTile method={m} locale={locale} />,
            }))}
          />
        </section>
      ) : null}

      <Container className="grid grid-cols-2 gap-x-6 gap-y-8 py-10 min-[901px]:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] min-[901px]:gap-10">
        <div className="col-span-2 min-[901px]:col-span-1">
          <p className="flex items-center gap-2.5 text-[18px] font-bold">
            <i aria-hidden="true" className="inline-block size-3 rotate-45 bg-volt" />
            <span>
              {t("brand.first")} <b className="text-volt">{t("brand.second")}</b>
            </span>
          </p>
          <p className="mt-3 max-w-[38ch] text-[13.5px] leading-[22px] text-fog">
            {t("footer.tagline")}
          </p>
          {wa || email ? (
            <ul className="mt-5 space-y-2 text-[13.5px]">
              {wa ? (
                <li>
                  <a
                    href={wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-bone transition-colors hover:text-volt"
                  >
                    <MessageCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                    {t("footer.contactWhatsapp")}
                  </a>
                </li>
              ) : null}
              {email ? (
                <li>
                  <a
                    href={`mailto:${email}`}
                    className="inline-flex items-center gap-2 text-bone transition-colors hover:text-volt"
                  >
                    <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
                    {email}
                  </a>
                </li>
              ) : null}
              {hours ? <li className="text-[12.5px] text-fog">{hours}</li> : null}
            </ul>
          ) : null}
        </div>

        <nav aria-label={t("footer.nav")} className="contents">
          {columns.map((col) => (
            <div key={col.title}>
              <h2 className="t-micro mb-3 text-fog">{col.title}</h2>
              <ul className="space-y-2 text-[14px]">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={localePath(locale, link.href)}
                      className="text-bone transition-colors hover:text-volt"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </Container>

      <div className="border-t border-steel">
        <Container className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4 text-[12.5px] leading-5 text-fog">
          <p>{t("footer.copyright", { year: new Date().getFullYear() })}</p>
          <p>{note}</p>
        </Container>
      </div>
    </footer>
  );
}
