"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { createTranslator, type Locale } from "@/i18n";
import type { ProductDetail } from "@/server/catalog/product";
import { contentLocale } from "@/i18n/config";

const STORAGE_KEY = "rd_cat_notice";

/**
 * Pop up info per kategori game (feedback klien, Batch 12B). Tampil sekali per sesi browser
 * untuk tiap versi isi (`key` berubah saat admin mengubah teks → tampil lagi).
 */
export function CategoryNotice({
  notice,
  locale,
}: {
  notice: NonNullable<ProductDetail["categoryNotice"]>;
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let seen: string[] = [];
    try {
      seen = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
    } catch {
      seen = [];
    }
    if (seen.includes(notice.key)) return;
    // Sedikit tunda agar halaman tampil dulu (dan setState tidak sinkron di dalam efek).
    const timer = window.setTimeout(() => setOpen(true), 250);
    return () => window.clearTimeout(timer);
  }, [notice.key]);

  function close() {
    setOpen(false);
    try {
      const seen = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...seen, notice.key].slice(-20)));
    } catch {
      // sessionStorage diblokir → pop up muncul lagi di kunjungan berikutnya, tidak fatal.
    }
  }

  const paragraphs = notice.body[contentLocale(locale)].split(/\n+/).filter((p) => p.trim());
  return (
    <Dialog
      open={open}
      onClose={close}
      title={notice.title[contentLocale(locale)] || t("categoryNotice.ok")}
      closeLabel={t("common.close")}
      footer={
        <Button onClick={close} data-testid="category-notice-ok">
          {t("categoryNotice.ok")}
        </Button>
      }
    >
      <div className="space-y-3 text-[14px] leading-[22px]">
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </Dialog>
  );
}
