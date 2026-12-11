import type { Metadata } from "next";

import { createTranslator } from "@/i18n";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "404 — Rusydani Diamond",
};

/**
 * 404 untuk URL yang tidak cocok dengan rute mana pun (mis. `/fr/x`).
 * Dibutuhkan karena root layout berada di bawah segmen dinamis `[locale]`
 * (docs Next: file-conventions/not-found → global-not-found). Locale belum
 * diketahui di sini, jadi teks ditampilkan dua bahasa dari kamus, bukan ditulis inline.
 */
export default function GlobalNotFound() {
  const id = createTranslator("id");
  const en = createTranslator("en");

  return (
    <html lang="id">
      <body className="bg-void text-bone">
        <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col justify-center px-5">
          <h1 className="text-[22px] leading-[30px] font-bold">{id("notFound.title")}</h1>
          <p className="mt-2 text-[15px] leading-6 text-fog">{id("notFound.message")}</p>
          <p lang="en" className="mt-6 text-[13px] leading-5 text-fog">
            {en("notFound.title")}. {en("notFound.message")}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {/* <a> biasa: pindah ke root layout lain selalu muat ulang penuh. */}
            <a
              href="/id"
              className="min-h-[44px] rounded-sm bg-volt px-5 text-[15px] leading-[44px] font-semibold text-void"
            >
              {id("common.backHome")}
            </a>
            <a
              href="/en"
              lang="en"
              className="min-h-[44px] rounded-sm border border-steel px-5 text-[15px] leading-[44px] text-fog"
            >
              {en("common.backHome")}
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
