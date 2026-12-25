"use client";

import Script from "next/script";

import type { LiveChatConfig } from "@/lib/livechat";

type ChatwootWindow = Window & {
  chatwootSettings?: { locale?: string; position?: "left" | "right" };
  chatwootSDK?: { run: (options: { websiteToken: string; baseUrl: string }) => void };
};

/**
 * Widget live chat (Chatwoot) — dimuat malas setelah halaman siap agar tidak membebani LCP.
 * Hanya dirender di storefront, dan hanya bila env chat diisi (lihat `lib/livechat.ts`).
 */
export function LiveChat({ config, locale }: { config: LiveChatConfig; locale: string }) {
  return (
    <Script
      id="chatwoot-sdk"
      src={`${config.baseUrl}/packs/js/sdk.js`}
      strategy="lazyOnload"
      onLoad={() => {
        const w = window as ChatwootWindow;
        w.chatwootSettings = { locale, position: "right" };
        w.chatwootSDK?.run({ websiteToken: config.websiteToken, baseUrl: config.baseUrl });
      }}
    />
  );
}
