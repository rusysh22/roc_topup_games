"use client";

import { Search } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

export function TrackForm({
  locale,
  initialInvoice = "",
}: {
  locale: Locale;
  initialInvoice?: string;
}) {
  const t = createTranslator(locale);
  const router = useRouter();
  const [invoice, setInvoice] = useState(initialInvoice);
  const [last4, setLast4] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    const inv = invoice.trim().toUpperCase();
    // Verifikasi: 4 digit akhir WhatsApp ATAU email pesanan (WhatsApp kini opsional).
    const raw = last4.trim();
    const isEmail = raw.includes("@");
    const value = isEmail ? raw : raw.replace(/\D/g, "");
    if (!inv || (isEmail ? value.length < 5 : value.length !== 4)) {
      setErrorMsg(t("trackPage.errors.invalidInput"));
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invoice: inv, last4: value, locale }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        redirectUrl?: string;
      };
      if (res.status === 429) {
        setErrorMsg(t("trackPage.errors.rateLimited"));
        return;
      }
      if (!res.ok || !data.ok || !data.redirectUrl) {
        setErrorMsg(t("trackPage.errors.notFound"));
        return;
      }
      router.push(data.redirectUrl as Route);
    } catch {
      setErrorMsg(t("trackPage.errors.notFound"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="chamfer-16 border border-steel bg-graphite p-6 sm:p-8">
      <div className="space-y-5">
        <div>
          <label
            htmlFor="track-invoice"
            className="mb-1.5 block text-[13px] font-semibold text-bone"
          >
            {t("trackPage.invoiceLabel")}
          </label>
          <input
            id="track-invoice"
            name="invoice"
            type="text"
            value={invoice}
            onChange={(e) => setInvoice(e.target.value)}
            placeholder={t("trackPage.invoicePlaceholder")}
            autoComplete="off"
            required
            className="h-11 w-full border border-steel bg-void px-3.5 font-mono text-[14px] text-bone uppercase outline-none focus:border-volt placeholder:font-sans placeholder:normal-case placeholder:text-ash"
          />
        </div>

        <div>
          <label htmlFor="track-last4" className="mb-1.5 block text-[13px] font-semibold text-bone">
            {t("trackPage.last4Label")}
          </label>
          <input
            id="track-last4"
            name="last4"
            type="text"
            value={last4}
            maxLength={254}
            onChange={(e) => setLast4(e.target.value)}
            placeholder={t("trackPage.last4Placeholder")}
            autoComplete="off"
            required
            className="h-11 w-full border border-steel bg-void px-3.5 font-mono text-[14px] text-bone outline-none focus:border-volt placeholder:font-sans placeholder:tracking-normal placeholder:text-ash"
          />
          <p className="mt-1.5 text-[12px] text-fog">{t("trackPage.last4Hint")}</p>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="border border-crimson/50 bg-crimson/10 px-4 py-3 text-[13px] text-crimson"
          >
            {errorMsg}
          </div>
        ) : null}

        <Button type="submit" disabled={busy} className="w-full gap-2">
          <Search size={16} aria-hidden="true" />
          {busy ? t("trackPage.submitting") : t("trackPage.submit")}
        </Button>
      </div>
    </form>
  );
}
