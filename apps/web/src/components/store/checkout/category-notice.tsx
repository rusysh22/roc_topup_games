"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { createTranslator, type Locale } from "@/i18n";
import { contentLocale } from "@/i18n/config";
import type { Notice } from "@/server/catalog/product";

const STORAGE_KEY = "rd_cat_notice";

function readSeen(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

/**
 * Antrean pop up info (Batch 12B, D-041): pop up kategori game saat halaman dibuka, lalu pop up
 * grup nominal (WDP, Diamond, …) saat kategori itu dipilih. Masing-masing tampil sekali per sesi
 * browser untuk tiap versi isi (`key` berubah saat admin mengubah isi → tampil lagi).
 */
export function NoticeQueue({
  notices,
  locale,
}: {
  notices: ReadonlyArray<Notice | undefined>;
  locale: Locale;
}) {
  const t = createTranslator(locale);
  // `null` = sessionStorage belum terbaca (render server / sebelum efek) → belum ada pop up.
  const [seen, setSeen] = useState<string[] | null>(null);

  useEffect(() => {
    // Sedikit tunda agar halaman tampil dulu (dan setState tidak sinkron di dalam efek).
    const timer = window.setTimeout(() => setSeen(readSeen()), 250);
    return () => window.clearTimeout(timer);
  }, []);

  const current = seen
    ? notices.find((n): n is Notice => Boolean(n) && !seen.includes(n!.key))
    : undefined;

  function close() {
    if (!current) return;
    const next = [...(seen ?? []), current.key].slice(-30);
    setSeen(next);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // sessionStorage diblokir → pop up muncul lagi di kunjungan berikutnya, tidak fatal.
    }
  }

  const lang = contentLocale(locale);
  const paragraphs = current ? current.body[lang].split(/\n+/).filter((p) => p.trim()) : [];
  return (
    <Dialog
      open={Boolean(current)}
      onClose={close}
      title={current?.title[lang] || t("categoryNotice.title")}
      closeLabel={t("common.close")}
      footer={
        <Button onClick={close} data-testid="category-notice-ok">
          {t("categoryNotice.ok")}
        </Button>
      }
    >
      {current?.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- media CMS, ukuran bebas
        <img
          src={current.imageUrl}
          alt=""
          className="mb-4 block max-h-[45dvh] w-full border border-steel bg-void object-contain"
        />
      ) : null}
      <div className="space-y-2 text-[14px] leading-[22px]">
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </Dialog>
  );
}
