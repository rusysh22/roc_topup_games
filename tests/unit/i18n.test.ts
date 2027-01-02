import { describe, expect, it } from "vitest";

import {
  DEFAULT_LOCALE,
  createTranslator,
  getMessages,
  isLocale,
  matchAcceptLanguage,
  resolveLocale,
} from "../../apps/web/src/i18n";
import en from "../../apps/web/src/i18n/messages/en";
import id from "../../apps/web/src/i18n/messages/id";
import ko from "../../apps/web/src/i18n/messages/ko";
import { contentLocale } from "../../apps/web/src/i18n/config";
import { codeLabel } from "../../apps/web/src/i18n/codes";
import { formatDateWib, formatMoney } from "../../apps/web/src/lib/format";
import { localizedAlternates } from "../../apps/web/src/lib/seo";

/**
 * Kamus i18n — 02_PRD §6.10 (I18N-01…04).
 * Kunci `id` & `en` harus sinkron; bila tidak, tipe `Messages` pun gagal saat typecheck.
 * Tes ini menangkapnya saat runtime juga (mis. objek yang disusun dinamis).
 */

type Flat = Map<string, string>;

function flatten(node: unknown, prefix = "", acc: Flat = new Map()): Flat {
  if (typeof node === "string") {
    acc.set(prefix, node);
    return acc;
  }
  if (typeof node === "object" && node !== null) {
    for (const [key, value] of Object.entries(node)) {
      flatten(value, prefix ? `${prefix}.${key}` : key, acc);
    }
  }
  return acc;
}

const idFlat = flatten(id);
const enFlat = flatten(en);

describe("kamus id & en", () => {
  it("punya kunci yang persis sama", () => {
    expect([...enFlat.keys()].sort()).toEqual([...idFlat.keys()].sort());
  });

  it("tidak punya nilai kosong", () => {
    for (const [key, value] of [...idFlat, ...enFlat]) {
      expect(value.trim(), `kunci kosong: ${key}`).not.toBe("");
    }
  });

  it("memakai placeholder yang sama di kedua bahasa", () => {
    const placeholders = (value: string) =>
      [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

    for (const [key, value] of idFlat) {
      expect(placeholders(enFlat.get(key) ?? ""), `placeholder beda: ${key}`).toEqual(
        placeholders(value),
      );
    }
  });

  it("en tidak sama persis dengan id untuk string yang tampil (deteksi lupa terjemah)", () => {
    // Beberapa kunci memang sama di dua bahasa: nama merek, nama bahasa tujuan,
    // dan kata yang tidak diterjemahkan ("ok").
    const sharedByDesign = new Set([
      // Nama mata uang game (D-064).
      "cms.icon.presets.gem",
      // Refund: istilah sama di kedua bahasa (D-068).
      "accountLive.stats.refundStatus",
      "accountLive.stats.tabs.refunded",
      "order.refund.payoutChannel",
      "cms.icon.presets.delta",
      "cms.icon.presets.genesis",
      "cms.icon.presets.oneiric",
      "cms.icon.presets.token",
      "cms.icon.presets.robux",
      "cms.icon.presets.voucher",
      // Batch 12B: istilah sama di kedua bahasa (Top up, Reseller, Email, WhatsApp, PIN, Member).
      "header.navTopup",
      "header.navReseller",
      "header.menuTitle",
      "auth.fields.username",
      "checkout.item.flash",
      "cms.customer.fieldEmail",
      "cms.customer.fieldPhone",
      "checkout.pin.label",
      "auth.fields.phonePlaceholder",
      "priceList.tiers.COMMON",
      "priceList.tiers.RESELLER",
      "brand.first",
      "brand.second",
      "home.title",
      "health.ok",
      "common.toEnglish",
      "common.toIndonesian",
      "common.toKorean",
      // Kata serapan yang dipakai apa adanya di kedua bahasa.
      "footer.faq",
      "home.flashSale",
      "category.games",
      "category.ewallet",
      "category.live",
      // CMS: istilah yang sama di kedua bahasa (Menu, Edit, Total, Item, Status, Tier, Margin, Markup).
      "cms.brand",
      "cms.security.colDevice",
      "cms.security.colSource",
      "cms.menu",
      "cms.palette.shortcut",
      "cms.list.total",
      "cms.form.edit",
      "cms.sku.sections.item",
      "cms.sku.sections.status",
      "cms.sku.steps.item",
      "cms.sku.tier",
      "cms.sku.markupBp",
      "cms.sku.markupFlat",
      "cms.sku.margin",
      // Akun: istilah yang sama di kedua bahasa (Tier, Member, Reseller, Invoice, Email, WhatsApp, Password).
      "account.tier.label",
      "account.tier.COMMON",
      "cms.customer.internal",
      "account.tier.RESELLER",
      "account.orders.invoice",
      "account.settings.email",
      "account.settings.whatsapp",
      "account.settings.password",
      "account.gameIds.topUp",
      // Auth & akun (Batch 04): Email, Password, Game, Label, contoh nomor 08xxxxxxxxxx.
      "auth.fields.email",
      "auth.fields.password",
      "auth.signIn.tabPassword",
      "accountLive.gameIds.game",
      "accountLive.gameIds.label",
      "accountLive.profile.phonePlaceholder",
      // Checkout: nama metode, istilah serapan, dan contoh format yang sama di kedua bahasa.
      "checkout.metaTitle",
      "checkout.account.sandboxTag",
      "checkout.item.bonus",
      "checkout.item.delivery.MANUAL",
      "checkout.payment.groups.QRIS",
      "checkout.contact.whatsappPlaceholder",
      "checkout.summary.subtotal",
      "checkout.summary.total",
      "checkout.confirm.rows.game",
      "checkout.confirm.rows.whatsapp",
      "checkout.contact.email",
      "checkout.confirm.rows.email",
      // Order: istilah yang sama di kedua bahasa (Invoice, ATM, Game, Subtotal, Total).
      "order.invoice",
      "order.va.atm",
      "order.details.game",
      "order.details.subtotal",
      "order.details.total",
      // CMS: istilah serapan yang sama di kedua bahasa (Supplier, Gateway, Mode, Reseller, Invoice, Total).
      "cms.order.supplier",
      "cms.order.gateway",
      "cms.customer.mode",
      "cms.storeSettings.resellerSection",
      "cms.dashboard.colInvoice",
      "cms.dashboard.colTotal",
    ]);
    const identical = [...idFlat.keys()].filter(
      (key) => !sharedByDesign.has(key) && idFlat.get(key) === enFlat.get(key),
    );
    expect(identical).toEqual([]);
  });
});

describe("penerjemah", () => {
  it("mengembalikan teks locale yang diminta", () => {
    expect(createTranslator("id")("home.hotTitle")).toBe("Terlaris bulan ini");
    expect(createTranslator("en")("home.hotTitle")).toBe("Best sellers this month");
  });

  it("mengisi placeholder {nama} dan membiarkan yang tidak diberikan", () => {
    expect(createTranslator("id")("home.stock", { left: 28, total: 100 })).toBe("Sisa 28 dari 100");
    expect(createTranslator("en")("home.stock", { left: 28, total: 100 })).toBe("28 of 100 left");
    expect(createTranslator("id")("home.stock", { left: 3 })).toBe("Sisa 3 dari {total}");
  });

  it("menerjemahkan tanpa merusak placeholder yang tidak diberikan", () => {
    const t = createTranslator("id");
    expect(t("brand.first")).toBe("Maple");
    expect(t("common.retry")).toBe("Coba lagi");
  });

  it("memberi nilai default yang benar untuk locale en", () => {
    expect(createTranslator("en")("common.retry")).toBe("Try again");
    expect(getMessages(DEFAULT_LOCALE)).toBe(id);
  });
});

describe("deteksi locale", () => {
  it("hanya menerima id, en & ko", () => {
    expect(isLocale("id")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("ko")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it("membaca Accept-Language sesuai bobot q", () => {
    expect(matchAcceptLanguage("en-US,en;q=0.9,id;q=0.8")).toBe("en");
    expect(matchAcceptLanguage("id-ID,id;q=0.9,en;q=0.8")).toBe("id");
    expect(matchAcceptLanguage("ko-KR,ko;q=0.9,en;q=0.8")).toBe("ko");
    expect(matchAcceptLanguage("fr-FR,fr;q=0.9")).toBeNull();
    expect(matchAcceptLanguage("")).toBeNull();
    expect(matchAcceptLanguage(null)).toBeNull();
  });

  it("memberi prioritas cookie → Accept-Language → default (I18N-01)", () => {
    expect(resolveLocale({ cookieValue: "en", acceptLanguage: "id-ID,id;q=0.9" })).toBe("en");
    expect(resolveLocale({ cookieValue: undefined, acceptLanguage: "en-GB" })).toBe("en");
    expect(resolveLocale({ cookieValue: "xx", acceptLanguage: "fr" })).toBe("id");
    expect(resolveLocale({})).toBe("id");
  });
});

const koFlat = flatten(ko);
const placeholdersOf = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("kamus ko (Batch 13)", () => {
  it("punya kunci yang persis sama dengan id", () => {
    expect([...koFlat.keys()].sort()).toEqual([...idFlat.keys()].sort());
  });

  it("memakai placeholder yang sama dengan id", () => {
    for (const [key, value] of idFlat) {
      expect(placeholdersOf(koFlat.get(key) ?? ""), `placeholder beda: ${key}`).toEqual(
        placeholdersOf(value),
      );
    }
  });

  it("tidak punya nilai kosong (kecuali awalan judul yang memang kosong di Korea)", () => {
    const emptyByDesign = new Set(["auth.showcase.titleBefore"]);
    for (const [key, value] of koFlat) {
      if (emptyByDesign.has(key)) continue;
      expect(value.trim(), `kunci kosong: ${key}`).not.toBe("");
    }
  });

  it("teks storefront benar-benar diterjemahkan (bukan salinan en)", () => {
    const keys = [
      "home.hotTitle",
      "header.navPriceList",
      "checkout.summary.buy",
      "order.steps.done",
    ];
    for (const key of keys) {
      expect(koFlat.get(key), key).not.toBe(enFlat.get(key));
      expect(koFlat.get(key), key).toMatch(/[\uac00-\ud7a3]/);
    }
  });

  it("CMS tetap bahasa Inggris (CMS hanya id/en)", () => {
    expect(ko.cms).toBe(en.cms);
  });
});

describe("locale ko", () => {
  it("menerjemahkan UI ke Korea dan mengisi placeholder", () => {
    const t = createTranslator("ko");
    expect(t("home.hotTitle")).toBe("이번 달 베스트셀러");
    expect(t("home.stock", { left: 28, total: 100 })).toBe("100개 중 28개 남음");
    expect(getMessages("ko")).toBe(ko);
  });

  it("konten DB, kode, dan email memakai bahasa Inggris", () => {
    expect(contentLocale("ko")).toBe("en");
    expect(contentLocale("en")).toBe("en");
    expect(contentLocale("id")).toBe("id");
    expect(contentLocale(null)).toBe("id");
    expect(codeLabel("orderStatus", "SUCCESS", "ko")).toBe("Completed");
  });

  it("format uang IDR dan tanggal Korea", () => {
    expect(formatMoney(12500n, "ko")).toBe("Rp 12,500");
    expect(formatDateWib(new Date("2026-12-11T03:00:00Z"), "ko")).toBe("2026년 12월 11일");
  });

  it("hreflang memuat ko", () => {
    expect(localizedAlternates("ko", "/promo")).toEqual({
      canonical: "/ko/promo",
      languages: { id: "/id/promo", en: "/en/promo", ko: "/ko/promo", "x-default": "/id/promo" },
    });
  });
});
