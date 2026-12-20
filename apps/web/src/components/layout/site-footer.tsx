import Link from "next/link";

import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { getStoreContentConfig } from "@/server/content/service";

import { Container } from "./container";

/**
 * Footer storefront — mockup `footer`: garis atas steel, teks fog 13px, tautan dipisah titik.
 * Ruang bawah 96px agar tidak tertutup MobileCheckoutBar (Batch 03).
 */
export async function SiteFooter({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const content = await getStoreContentConfig().catch(() => null);
  const note =
    (locale === "en" ? content?.footer.noteEn || content?.footer.noteId : content?.footer.noteId) ||
    t("footer.note");

  const links = [
    { href: "games", label: t("footer.games") },
    { href: "price-list", label: t("footer.priceList") },
    { href: "promo", label: t("footer.promo") },
    { href: "articles", label: t("footer.articles") },
    { href: "track", label: t("footer.track") },
    { href: "page/about", label: t("footer.about") },
    { href: "page/terms", label: t("footer.terms") },
    { href: "page/privacy", label: t("footer.privacy") },
    { href: "help", label: t("footer.faq") },
    { href: "contact", label: t("footer.contact") },
  ] as const;

  return (
    <footer className="mt-16 border-t border-steel pt-8 pb-24 text-[13px] leading-5 text-fog">
      <Container>
        <nav aria-label={t("footer.nav")}>
          <ul className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <li className="font-semibold text-bone">
              {t("brand.first")} {t("brand.second")}
            </li>
            {links.map((link) => (
              <li key={link.href} className="flex items-center gap-2">
                <span aria-hidden="true">·</span>
                <Link
                  href={localePath(locale, link.href)}
                  className="transition-colors hover:text-bone"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-3">{note}</p>
      </Container>
    </footer>
  );
}
