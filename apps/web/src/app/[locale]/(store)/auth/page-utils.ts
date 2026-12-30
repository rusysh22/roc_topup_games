import { notFound } from "next/navigation";

import { createTranslator } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { safeNext } from "@/lib/auth/safe-next";

export type AuthPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function one(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

/** Locale + query yang sudah dibersihkan untuk halaman `/auth/*`. */
export async function readAuthPage({ params, searchParams }: AuthPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const q = await searchParams;
  const rawNext = one(q.next);
  return {
    locale: locale as Locale,
    t: createTranslator(locale),
    /** `""` bila tidak ada / tidak aman — aksi memakai default `/account`. */
    next: safeNext(rawNext, ""),
    email: one(q.email).trim().toLowerCase().slice(0, 254),
    q: (key: string) => one(q[key]),
  };
}

/** Judul `<title>` halaman auth dari kamus (`auth.meta.*`), termasuk `ko`. */
export function authTitle(
  locale: string,
  key: "signIn" | "signUp" | "verify" | "forgot" | "reset" | "twoFactor" | "secure",
): string {
  return createTranslator(isLocale(locale) ? locale : "id")(`auth.meta.${key}`);
}
