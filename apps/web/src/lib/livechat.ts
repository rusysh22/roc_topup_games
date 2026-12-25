/**
 * Live chat pembeli ↔ admin (paket 360X, Batch 13) — Chatwoot self-host di VPS Klien.
 * Diatur lewat env (bukan CMS) karena CSP dibangun dari env saat build (`next.config.ts`):
 * host chat hanya masuk CSP bila chat aktif. Tanpa dependensi agar bisa dipakai `next.config.ts`.
 *
 * Host yang dibutuhkan widget (developers.chatwoot.com/self-hosted/restricted-instances):
 * loader `/packs/js/sdk.js`, iframe `/widget`, API `/api/v1/widget/*`, WebSocket `wss://…/cable`.
 */
export type LiveChatConfig = {
  provider: "chatwoot";
  baseUrl: string;
  websiteToken: string;
};

/** `CHATWOOT_BASE_URL` (https, origin saja) + `CHATWOOT_WEBSITE_TOKEN` (dari tab Configuration inbox). */
export function resolveLiveChat(env: Record<string, string | undefined>): LiveChatConfig | null {
  const rawUrl = env.CHATWOOT_BASE_URL?.trim() ?? "";
  const token = env.CHATWOOT_WEBSITE_TOKEN?.trim() ?? "";
  if (!rawUrl || !token) return null;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(token)) return null;

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    return null;
  }
  return { provider: "chatwoot", baseUrl: url.origin, websiteToken: token };
}

/** Tambahan CSP per direktif; kosong bila chat tidak aktif. */
export function liveChatCsp(config: LiveChatConfig | null): {
  script: string;
  connect: string;
  frame: string;
  img: string;
} {
  if (!config) return { script: "", connect: "", frame: "", img: "" };
  const origin = config.baseUrl;
  const ws = origin.replace(/^http/, "ws");
  return {
    script: ` ${origin}`,
    connect: ` ${origin} ${ws}`,
    frame: ` ${origin}`,
    img: ` ${origin}`,
  };
}
