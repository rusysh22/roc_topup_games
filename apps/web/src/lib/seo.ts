import type { Locale } from "@/i18n/config";

export function siteBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.APP_URL || env.BETTER_AUTH_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

/** Alternates kanonik + hreflang ID/EN/KO/x-default (PRD §9 SEO). */
export function localizedAlternates(locale: Locale, subPath = "") {
  const clean = subPath.startsWith("/") || subPath === "" ? subPath : `/${subPath}`;
  return {
    canonical: `/${locale}${clean}`,
    languages: {
      id: `/id${clean}`,
      en: `/en${clean}`,
      ko: `/ko${clean}`,
      "x-default": `/id${clean}`,
    },
  };
}
