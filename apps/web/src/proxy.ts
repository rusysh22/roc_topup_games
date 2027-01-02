import { NextResponse, type NextRequest } from "next/server";

import { LOCALE_COOKIE, isLocale, resolveLocale } from "@/i18n/config";
import { PATH_HEADER } from "@/lib/auth/safe-next";
import { BLOCKED_ROUTE, BLOCKED_URL_HEADER, scanRequest } from "@/lib/security/request-scan";

/**
 * Next 16: berkas ini adalah pengganti `middleware.ts` (PROXY_FILENAME = "proxy").
 *
 * Tanggung jawab (02_PRD §6.10 I18N-01):
 * 1. `/` → `/{locale}` dengan urutan cookie `rd_locale` → `Accept-Language` → `id`.
 * 2. URL tanpa prefiks locale (mis. `/topup/x`) → `/{locale}/topup/x`.
 * 3. `/ko/cms/*` → `/en/cms/*` (CMS hanya id/en).
 * 4. Pemindai celah (`/.env`, `/wp-login.php`, injeksi di query) → dicatat & dibalas 404 (D-077).
 * URL yang sudah berprefiks locale diteruskan apa adanya; `<html lang>` ditulis oleh
 * root layout `app/[locale]/layout.tsx` dari segmen URL.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (scanRequest(pathname, search)) {
    const headers = new Headers(request.headers);
    // Header HTTP hanya ASCII; alamat dari `nextUrl` sudah tersandi, sisanya dibuang.
    headers.set(BLOCKED_URL_HEADER, `${pathname}${search}`.replace(/[^\x20-\x7e]/g, "?"));
    return NextResponse.rewrite(new URL(BLOCKED_ROUTE, request.url), { request: { headers } });
  }
  const segments = pathname.split("/").filter(Boolean);
  const first = segments[0];

  // CMS hanya id/en (tim internal): `/ko/cms/...` → `/en/cms/...`.
  if (first === "ko" && segments[1] === "cms") {
    const target = request.nextUrl.clone();
    target.pathname = `/en${pathname.slice(3)}`;
    return NextResponse.redirect(target);
  }

  if (isLocale(first)) {
    // Path asli untuk server component (layout tidak tahu URL anak): dipakai `requireUser`
    // agar `?next=` mengarah ke halaman yang diminta, bukan ke induk layout.
    const headers = new Headers(request.headers);
    headers.set(PATH_HEADER, `${pathname}${search}`);
    return NextResponse.next({ request: { headers } });
  }

  const locale = resolveLocale({
    cookieValue: request.cookies.get(LOCALE_COOKIE)?.value,
    acceptLanguage: request.headers.get("accept-language"),
  });

  const target = request.nextUrl.clone();
  target.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  target.search = search;

  return NextResponse.redirect(target);
}

export const config = {
  // Lewati aset statis, SEO (sitemap/robots), API, dan berkas Next agar tidak ada redirect tak perlu.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|sitemap\\.xml|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|webp|ico|woff2)$).*)",
  ],
};
