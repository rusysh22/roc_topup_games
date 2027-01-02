/** Aturan murni analitik kunjungan (D-077): dipakai server, CMS, dan unit test. */
export const PAGE_KINDS = [
  "HOME",
  "PRODUCT",
  "CATALOG",
  "ORDER",
  "TRACK",
  "ACCOUNT",
  "AUTH",
  "CONTENT",
] as const;
export type PageKind = (typeof PAGE_KINDS)[number];

const KINDS: [RegExp, PageKind][] = [
  [/^\/$/, "HOME"],
  [/^\/topup\/[^/]+/, "PRODUCT"],
  [/^\/(?:games|search|promo)(?:\/|$)/, "CATALOG"],
  [/^\/order(?:\/|$)/, "ORDER"],
  [/^\/track(?:\/|$)/, "TRACK"],
  [/^\/account(?:\/|$)/, "ACCOUNT"],
  [/^\/auth(?:\/|$)/, "AUTH"],
];

/**
 * Alamat yang aman disimpan: tanpa bahasa, tanpa query (bisa berisi token pesanan), dan nomor
 * invoice dibuang. `null` = bukan halaman toko.
 */
export function normalizePagePath(raw: string): { path: string; kind: PageKind } | null {
  const clean = raw.split(/[?#]/)[0]!.toLowerCase();
  const m = /^\/(?:id|en|ko)(\/.*)?$/.exec(clean);
  if (!m) return null;
  let path = (m[1] ?? "/").replace(/\/+$/, "") || "/";
  if (path.length > 120 || !/^[a-z0-9/_-]+$/.test(path)) return null;
  if (/^\/(?:cms|dev)(?:\/|$)/.test(path)) return null;
  if (/^\/order\//.test(path)) path = "/order";
  const kind = KINDS.find(([re]) => re.test(path))?.[1] ?? "CONTENT";
  return { path, kind };
}

const BOT =
  /bot\b|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python|axios|node-fetch|go-http|facebookexternalhit|whatsapp/i;

export function isBot(userAgent: string): boolean {
  return userAgent.length < 20 || BOT.test(userAgent);
}

export type DeviceKind = "MOBILE" | "TABLET" | "DESKTOP";

export function deviceOf(userAgent: string): DeviceKind {
  if (/ipad|tablet|(?:android(?!.*mobile))/i.test(userAgent)) return "TABLET";
  return /mobi|iphone|android/i.test(userAgent) ? "MOBILE" : "DESKTOP";
}

/** `utm_source` menang atas perujuk; perujuk dari situs sendiri dianggap kunjungan langsung. */
export function sourceOf(utm: string, referrer: string, ownHost: string): string {
  const tag = utm
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 40);
  if (tag) return tag;
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^(?:www|m|l|lm)\./, "");
    return host && host !== ownHost.split(":")[0]!.replace(/^www\./, "") ? host.slice(0, 80) : "";
  } catch {
    return "";
  }
}
