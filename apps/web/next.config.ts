import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";

/**
 * Monorepo: `.env` ada di root repo, sedangkan Next hanya memuat `.env` dari `apps/web`.
 * Muat root `.env` (bila ada) untuk dev & start lokal. Production memakai env asli
 * dari platform; `loadEnvFile` tidak menimpa variabel yang sudah ada.
 */
const rootEnv = join(dirname(fileURLToPath(import.meta.url)), "..", "..", ".env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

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
};

export default nextConfig;
