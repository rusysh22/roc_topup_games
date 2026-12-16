"use client";

import { MessageSquare } from "lucide-react";
import { useEffect, useState } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator, type Locale } from "@/i18n";
import { contentLines } from "@/lib/checkout/content";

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
  locale,
}: {
  howTo: string;
  terms: string;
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
          { value: "reviews", label: t("checkout.info.reviews") },
        ]}
        value={tab}
        onValueChange={setTab}
        label={t("checkout.info.label")}
        idBase="info"
        className="px-2"
      />
      <div id="info-panel" role="tabpanel" aria-labelledby={`info-tab-${tab}`} tabIndex={0}>
        {tab === "reviews" ? (
          <EmptyState
            icon={MessageSquare}
            title={t("checkout.info.reviewsEmptyTitle")}
            description={t("checkout.info.reviewsEmptyMessage")}
            className="py-8"
          />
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
