"use client";

import { MessageSquare, Star } from "lucide-react";
import { useEffect, useState } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator, type Locale } from "@/i18n";
import { contentLines } from "@/lib/checkout/content";
import { formatDateTimeShortWib } from "@/lib/format";
import type { ProductDetail } from "@/server/catalog/product";

import { SubTabs } from "./sub-tabs";

/**
 * Info produk (02 CHK-22), mockup `.info-tabs`: "Cara top up", "Syarat & ketentuan" (konten CMS
 * per game, baris = poin), "Ulasan". Ulasan belum ada (Batch 09) → state kosong jujur, tanpa
 * angka karangan. Tidak ada modal otomatis. Event `rd:show-terms` (dari dialog konfirmasi)
 * membuka tab S&K.
 */

type Tab = "how" | "terms" | "reviews";

export const SHOW_TERMS_EVENT = "rd:show-terms";

export function InfoTabs({
  howTo,
  terms,
  reviews = [],
  rating = { count: 0, averageX10: 0 },
  locale,
}: {
  howTo: string;
  terms: string;
  reviews?: ProductDetail["reviews"];
  rating?: ProductDetail["rating"];
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const [tab, setTab] = useState<Tab>("how");

  useEffect(() => {
    const onShow = () => setTab("terms");
    window.addEventListener(SHOW_TERMS_EVENT, onShow);
    return () => window.removeEventListener(SHOW_TERMS_EVENT, onShow);
  }, []);

  const list = tab === "how" ? contentLines(howTo) : tab === "terms" ? contentLines(terms) : [];

  return (
    <section
      id="info"
      aria-label={t("checkout.info.label")}
      className="mt-2 scroll-mt-28 border border-steel bg-carbon"
    >
      <SubTabs<Tab>
        items={[
          { value: "how", label: t("checkout.info.howTo") },
          { value: "terms", label: t("checkout.info.terms") },
          {
            value: "reviews",
            label:
              rating.count > 0
                ? `${t("checkout.info.reviews")} (${rating.count})`
                : t("checkout.info.reviews"),
          },
        ]}
        value={tab}
        onValueChange={setTab}
        label={t("checkout.info.label")}
        idBase="info"
        className="px-2"
      />
      <div id="info-panel" role="tabpanel" aria-labelledby={`info-tab-${tab}`} tabIndex={0}>
        {tab === "reviews" ? (
          reviews.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title={t("checkout.info.reviewsEmptyTitle")}
              description={t("checkout.info.reviewsEmptyMessage")}
              className="py-8"
            />
          ) : (
            <ul className="divide-y divide-steel">
              {reviews.map((r) => (
                <li key={r.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[13px] font-semibold text-bone">{r.authorMask}</span>
                      <span
                        role="img"
                        className="flex items-center gap-0.5"
                        aria-label={`${r.rating}/5`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            size={13}
                            className={star <= r.rating ? "fill-volt text-volt" : "text-steel"}
                            aria-hidden="true"
                          />
                        ))}
                      </span>
                    </div>
                    <time className="text-[12px] text-fog">
                      {formatDateTimeShortWib(new Date(r.createdAt), locale)}
                    </time>
                  </div>
                  {r.comment ? (
                    <p className="mt-2 text-[14px] leading-5 text-bone">{r.comment}</p>
                  ) : null}
                  {r.reply ? (
                    <div className="mt-3 border-l-2 border-volt bg-graphite px-3 py-2 text-[13px] text-fog">
                      <span className="block text-[11px] font-semibold text-volt">
                        {t("checkout.info.reviewsReplyLabel")}
                      </span>
                      <p className="mt-0.5 text-bone">{r.reply}</p>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )
        ) : list.length > 0 ? (
          <ol className="list-decimal py-4 pr-5 pb-5 pl-9 text-[14px] leading-[22px] text-fog">
            {list.map((l, i) => (
              <li key={i} className="my-1">
                {l}
              </li>
            ))}
          </ol>
        ) : (
          <p className="px-5 py-4 text-[14px] text-fog">{t("checkout.info.empty")}</p>
        )}
      </div>
    </section>
  );
}
