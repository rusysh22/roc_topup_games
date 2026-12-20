"use client";

import { useEffect, useRef } from "react";

/**
 * Cloudflare Turnstile ("verifikasi robot", OI-20, D-041). Hanya dirender bila
 * `NEXT_PUBLIC_TURNSTILE_SITE_KEY` diisi; server memverifikasi lewat `TURNSTILE_SECRET`.
 * Token ditulis Turnstile ke input tersembunyi `cf-turnstile-response` di dalam form.
 * `resetKey` berubah (mis. setelah submit gagal) → widget diulang karena token sekali pakai.
 */

type TurnstileApi = {
  render: (
    el: HTMLElement,
    opts: {
      sitekey: string;
      theme?: "dark" | "light" | "auto";
      language?: string;
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
    },
  ) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = SCRIPT_SRC;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      scriptPromise = null;
      reject(new Error("turnstile"));
    };
    document.head.appendChild(el);
  });
  return scriptPromise;
}

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

export function Turnstile({
  locale,
  resetKey,
  onToken,
}: {
  locale: string;
  resetKey?: unknown;
  onToken?: (token: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const tokenCb = useRef(onToken);
  useEffect(() => {
    tokenCb.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile || widget.current) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: "dark",
          language: locale,
          callback: (token) => tokenCb.current?.(token),
          "expired-callback": () => tokenCb.current?.(""),
        });
      })
      .catch(() => {
        // Skrip gagal dimuat: server menolak dengan pesan "verifikasi gagal" yang jelas.
      });
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [locale]);

  useEffect(() => {
    if (resetKey === undefined || !widget.current || !window.turnstile) return;
    window.turnstile.reset(widget.current);
    tokenCb.current?.("");
  }, [resetKey]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={box} className="min-h-[65px]" data-testid="turnstile" />;
}
