import { describe, expect, it } from "vitest";

import { liveChatCsp, resolveLiveChat } from "../../apps/web/src/lib/livechat";
import { maskBuyer, minutesBetween, relativeAgo } from "../../apps/web/src/lib/recent-transactions";

/** Batch 13 — fitur paket 360X (MapleCGG). */

describe("transaksi terbaru: masker pembeli", () => {
  it("memakai nama akun toko dan menyamarkannya", () => {
    expect(
      maskBuyer({ userName: "Aditya Pratama", nickname: "DaniGG", phone: "6281234567890" }),
    ).toBe("Ad***a");
  });

  it("tamu memakai nickname game bila nama akun kosong", () => {
    expect(maskBuyer({ userName: null, nickname: "DaniGG", phone: "" })).toBe("Da***G");
  });

  it("tanpa nama memakai 2 digit akhir WA, tanpa digit lain", () => {
    const masked = maskBuyer({ userName: "", nickname: "", phone: "6281234567890" });
    expect(masked).toBe("Buyer ••••90");
    expect(masked).not.toContain("812345");
  });

  it("tanpa data sama sekali tetap aman", () => {
    expect(maskBuyer({})).toBe("Buyer ***");
  });
});

describe("transaksi terbaru: waktu relatif", () => {
  const base = new Date("2026-12-25T10:00:00Z");

  it("menghitung menit tanpa nilai negatif", () => {
    expect(minutesBetween(new Date("2026-12-25T09:57:30Z"), base)).toBe(2);
    expect(minutesBetween(new Date("2026-12-25T10:05:00Z"), base)).toBe(0);
  });

  it("memilih bucket yang tepat", () => {
    expect(relativeAgo(0)).toEqual({ key: "justNow", n: 0 });
    expect(relativeAgo(59)).toEqual({ key: "minutesAgo", n: 59 });
    expect(relativeAgo(125)).toEqual({ key: "hoursAgo", n: 2 });
    expect(relativeAgo(60 * 24 * 3 + 5)).toEqual({ key: "daysAgo", n: 3 });
  });
});

describe("live chat (Chatwoot)", () => {
  it("nonaktif bila env kosong atau tidak valid", () => {
    expect(resolveLiveChat({})).toBeNull();
    expect(resolveLiveChat({ CHATWOOT_BASE_URL: "https://chat.example.com" })).toBeNull();
    expect(
      resolveLiveChat({
        CHATWOOT_BASE_URL: "http://chat.example.com",
        CHATWOOT_WEBSITE_TOKEN: "abcdEFGH1234",
      }),
    ).toBeNull();
    expect(
      resolveLiveChat({
        CHATWOOT_BASE_URL: "https://chat.example.com",
        CHATWOOT_WEBSITE_TOKEN: "bad token!",
      }),
    ).toBeNull();
    expect(liveChatCsp(null)).toEqual({ script: "", connect: "", frame: "", img: "" });
  });

  it("memakai origin saja dan membuka host chat + websocket di CSP", () => {
    const cfg = resolveLiveChat({
      CHATWOOT_BASE_URL: "https://chat.example.com/some/path",
      CHATWOOT_WEBSITE_TOKEN: "abcdEFGH1234",
    });
    expect(cfg).toEqual({
      provider: "chatwoot",
      baseUrl: "https://chat.example.com",
      websiteToken: "abcdEFGH1234",
    });
    const csp = liveChatCsp(cfg);
    expect(csp.script).toBe(" https://chat.example.com");
    expect(csp.connect).toBe(" https://chat.example.com wss://chat.example.com");
    expect(csp.frame).toBe(" https://chat.example.com");
  });
});
