"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { createTranslator, type Locale } from "@/i18n";

import { Button } from "./button";

/** Tombol "Salin" → "Tersalin" 1,5 dtk; tiap tombol punya keadaan sendiri. */
export function CopyButton({
  value,
  label,
  locale,
  testId,
}: {
  value: string;
  /** Yang disalin, untuk pembaca layar, mis. "Invoice". */
  label: string;
  locale: Locale;
  testId?: string;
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
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard ditolak: pembeli masih bisa menyalin manual dari teksnya.
    }
  }

  return (
    <Button variant="secondary" size="sm" className="shrink-0" onClick={copy} data-testid={testId}>
      {copied ? (
        <Check size={14} className="text-volt" aria-hidden="true" />
      ) : (
        <Copy size={14} aria-hidden="true" />
      )}
      <span aria-live="polite">{copied ? t("common.copied") : t("common.copy")}</span>
      <span className="sr-only">{label}</span>
    </Button>
  );
}
