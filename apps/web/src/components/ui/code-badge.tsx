"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";

/**
 * CodeBadge — nomor VA / invoice / kode voucher (07 §4: JetBrains Mono, 18/24, 500).
 * Tombol salin: ikon salin → centang (cross-fade), teks "Tersalin" 1,5 dtk (P3).
 */
export function CodeBadge({
  code,
  locale,
  label,
  copyValue,
  className,
}: {
  code: string;
  /** Nilai yang disalin bila berbeda dari tampilan (mis. kunci dikelompokkan dengan spasi). */
  copyValue?: string;
  locale: Locale;
  /** Label di atas kode, mis. "Nomor Virtual Account". */
  label?: string;
  className?: string;
}) {
  const t = createTranslator(locale);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyValue ?? code);
      setCopied(true);
    } catch {
      // Clipboard ditolak (izin/iframe): biarkan pengguna menyalin manual dari teks.
    }
  }

  return (
    <div className={className}>
      {label ? <p className="mb-1.5 text-[13px] leading-5 text-fog">{label}</p> : null}
      <div className="flex items-center gap-3 border border-steel bg-graphite py-2 pr-2 pl-3.5">
        <span
          className={cx(
            "t-mono min-w-0 flex-1 select-all",
            code.includes(" ") ? "break-words" : "break-all",
          )}
        >
          {code}
        </span>
        <button
          type="button"
          onClick={copy}
          className={cx(
            "inline-flex h-9 shrink-0 items-center gap-2 border px-3 text-[14px] font-medium transition-colors duration-[140ms]",
            copied ? "border-volt text-volt" : "border-steel text-bone hover:border-bone",
          )}
        >
          <span className="relative size-4" aria-hidden="true">
            <Copy
              size={16}
              strokeWidth={1.5}
              className={cx(
                "absolute inset-0 transition-opacity duration-[140ms]",
                copied && "opacity-0",
              )}
            />
            <Check
              size={16}
              strokeWidth={2}
              className={cx(
                "absolute inset-0 transition-opacity duration-[140ms]",
                !copied && "opacity-0",
              )}
            />
          </span>
          <span aria-live="polite">{copied ? t("common.copied") : t("common.copy")}</span>
        </button>
      </div>
    </div>
  );
}
