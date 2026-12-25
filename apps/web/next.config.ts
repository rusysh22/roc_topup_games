import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";

import { liveChatCsp, resolveLiveChat } from "./src/lib/livechat";

/**
 * Monorepo: `.env` ada di root repo, sedangkan Next hanya memuat `.env` dari `apps/web`.
 * Muat root `.env` (bila ada) untuk dev & start lokal. Production memakai env asli
 * dari platform; `loadEnvFile` tidak menimpa variabel yang sudah ada.
 */
const rootEnv = join(dirname(fileURLToPath(import.meta.url)), "..", "..", ".env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const isHttps =
  (process.env.APP_URL ?? "").startsWith("https://") ||
  (process.env.BETTER_AUTH_URL ?? "").startsWith("https://");

const turnstileHost = process.env.TURNSTILE_SITE_KEY ? " https://challenges.cloudflare.com" : "";
// Live chat (Batch 13): host Chatwoot hanya masuk CSP bila env chat diisi saat build.
const chat = liveChatCsp(resolveLiveChat(process.env));

const cspHeader = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV !== "production" ? " 'unsafe-eval'" : ""}${turnstileHost}${chat.script}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${chat.img}`,
  "font-src 'self' data:",
  `connect-src 'self'${turnstileHost}${chat.connect}`,
  `frame-src 'self'${turnstileHost}${chat.frame}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: "standalone",
  typedRoutes: true,
  // Prisma & BigInt harus tetap server-side; jangan pernah bocor ke bundle klien.
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "pg"],
  // Playwright & smoke test memakai 127.0.0.1, bukan localhost (05 §2, README).
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  experimental: {
    // Root layout ada di `app/[locale]/`, jadi 404 untuk URL tanpa rute memakai
    // `app/global-not-found.tsx` (docs: file-conventions/not-found).
    globalNotFound: true,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          ...(isHttps
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
