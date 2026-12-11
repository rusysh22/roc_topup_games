/**
 * English dictionary. Must satisfy the exact shape of `id.ts` (see `satisfies Messages`).
 * Any key drift fails `npm run typecheck` and `tests/unit/i18n.test.ts`.
 */
import cmsEn from "./cms-en";
import type { Messages } from "./id";

const en = {
  common: {
    language: "Language",
    indonesian: "Indonesian",
    english: "English",
    toEnglish: "Switch to English",
    toIndonesian: "Switch to Indonesian",
    loading: "Loading…",
    processing: "Processing…",
    error: "Something went wrong",
    errorMessage: "This page failed to load. Please try again in a moment.",
    retry: "Try again",
    backHome: "Back to home",
    close: "Close",
    copy: "Copy",
    copied: "Copied",
    showMore: "Show more",
    showLess: "Show less",
  },
  meta: {
    title: "Rusydani Diamond — Fast, automated game top-ups",
    description: "Game top-ups and digital products, fast and automated.",
  },
  brand: {
    first: "Rusydani",
    second: "Diamond",
  },
  header: {
    home: "Rusydani Diamond, go to home",
    search: "Search",
    searchPlaceholder: "Search games, vouchers, mobile credit…",
    signIn: "Sign in",
  },
  footer: {
    about: "About",
    terms: "Terms & conditions",
    privacy: "Privacy policy",
    faq: "FAQ",
    contact: "Contact support",
    nav: "Site links",
    note: "Prices include tax. Payments are processed by official partners.",
  },
  home: {
    title: "Rusydani Diamond",
    description: "Game top-ups and digital products, fast and automated.",
    promoRegion: "Promotions",
    slideLabel: "Slide {current} of {total}",
    continueTitle: "Continue top-up",
    flashSale: "Flash sale",
    endsIn: "Ends in",
    stock: "{left} of {total} left",
    hotTitle: "Best sellers this month",
    categories: "Product categories",
    trustLabel: "Rusydani Diamond in numbers",
    trustTransactions: "successful transactions",
    trustDelivery: "average delivery time",
    trustSeconds: "sec",
    trustRating: "from {count} reviews",
    trustMethods: "payment methods",
    emptyTitle: "The catalog is being prepared",
    emptyMessage: "Products will appear here soon. Please check back later.",
  },
  category: {
    games: "Games",
    voucher: "Vouchers",
    pulsa: "Credit & Data",
    ewallet: "E-Wallet",
    live: "Live Streaming",
  },
  toast: {
    region: "Notifications",
    dismiss: "Dismiss notification",
  },
  countdown: {
    hours: "hours",
    minutes: "minutes",
    seconds: "seconds",
  },
  cms: cmsEn,
  health: {
    ok: "ok",
  },
  notFound: {
    title: "Page not found",
    message: "This address does not exist. Check the link again.",
  },
} as const satisfies Messages;

export default en;
