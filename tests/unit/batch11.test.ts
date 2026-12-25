import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { localizedAlternates, siteBaseUrl } from "../../apps/web/src/lib/seo";
import { checkOrderRateLimits } from "../../apps/web/src/server/orders/rate-limit";
import { resetRateLimits } from "../../apps/web/src/server/rate-limit";

describe("Batch 11 — SEO helpers & order rate limits", () => {
  it("builds canonical and hreflang alternates for id/en/ko", () => {
    const prodEnv = { APP_URL: "https://rusydanidiamond.id/" } as unknown as NodeJS.ProcessEnv;
    expect(siteBaseUrl(prodEnv)).toBe("https://rusydanidiamond.id");

    expect(localizedAlternates("id", "/topup/arena-legends")).toEqual({
      canonical: "/id/topup/arena-legends",
      languages: {
        id: "/id/topup/arena-legends",
        en: "/en/topup/arena-legends",
        ko: "/ko/topup/arena-legends",
        "x-default": "/id/topup/arena-legends",
      },
    });
  });

  it("enforces PRD §7.8 order creation rate limit per IP and per WhatsApp in production", () => {
    resetRateLimits();
    const now = 1_700_000_000_000;
    const prodEnv = { NODE_ENV: "production" } as unknown as NodeJS.ProcessEnv;

    // 10 per IP allowed; 11th rejected
    for (let i = 0; i < 10; i++) {
      expect(checkOrderRateLimits("203.0.113.10", `62812000000${i}`, now, prodEnv).ok).toBe(true);
    }
    expect(checkOrderRateLimits("203.0.113.10", "628120000099", now, prodEnv).ok).toBe(false);

    // 10 per WhatsApp number across varying IPs in production; 11th rejected
    const sharedWa = "6281111222333";
    for (let i = 0; i < 10; i++) {
      expect(checkOrderRateLimits(`203.0.114.${i + 1}`, sharedWa, now, prodEnv).ok).toBe(true);
    }
    expect(checkOrderRateLimits("203.0.114.99", sharedWa, now, prodEnv).ok).toBe(false);
  });
});
