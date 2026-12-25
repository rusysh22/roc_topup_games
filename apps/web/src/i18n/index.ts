import { DEFAULT_LOCALE, contentLocale, type Locale } from "./config";
import en from "./messages/en";
import id from "./messages/id";
import ko from "./messages/ko";

export type { Locale } from "./config";
export { DEFAULT_LOCALE, LOCALES, isLocale, matchAcceptLanguage, resolveLocale } from "./config";
export type { Messages } from "./messages/id";

export type Dictionaries = Record<Locale, unknown>;

/** Path bertitik ke nilai string di kamus, mis. `"home.title"`. Dibatasi tipe. */
export type MessageKey = DotPaths<typeof id>;

type Leaf = string | number;

type DotPaths<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends Leaf
    ? `${Prefix}${K}`
    : T[K] extends object
      ? `${Prefix}${K}.${DotPaths<T[K]>}`
      : never;
}[keyof T & string];

const DICTIONARIES = { id, en, ko } as const;

export function getMessages(locale: Locale): (typeof DICTIONARIES)[Locale] {
  return DICTIONARIES[locale] ?? id;
}

function lookup(dict: unknown, key: string): string | undefined {
  let node: unknown = dict;
  for (const segment of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[segment];
  }
  return typeof node === "string" ? node : undefined;
}

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/**
 * Buat penerjemah untuk satu locale.
 * Kunci hilang → bahasa cadangan (ko → en → id), lalu kunci itu sendiri (terlihat di dev, tidak pernah crash di produksi).
 */
export function createTranslator(locale: Locale): Translate {
  const dict = getMessages(locale);
  // ko → en → id; en → id; id → id.
  const fallback = getMessages(contentLocale(locale));
  const last = getMessages(DEFAULT_LOCALE);

  return (key, vars) => {
    const template = lookup(dict, key) ?? lookup(fallback, key) ?? lookup(last, key) ?? key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in vars ? String(vars[name]) : match,
    );
  };
}
