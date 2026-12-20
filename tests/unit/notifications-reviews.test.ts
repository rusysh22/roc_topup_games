import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { maskReviewerName } from "../../apps/web/src/lib/reviews";
import {
  maskEmailRecipient,
  renderTemplate,
  wrapNotificationHtml,
} from "../../apps/web/src/server/notifications/templates";
import { sendWhatsappMessage } from "../../apps/web/src/server/notifications/whatsapp";

describe("Notification templates & WhatsApp adapter", () => {
  const prevUrl = process.env.WA_PROVIDER_URL;

  afterEach(() => {
    if (prevUrl === undefined) delete process.env.WA_PROVIDER_URL;
    else process.env.WA_PROVIDER_URL = prevUrl;
  });

  it("renders {variable} placeholders and leaves missing ones empty", () => {
    const out = renderTemplate("Order {invoice} ({game}) total {total} ref={serial}", {
      invoice: "INV-001",
      game: "Arena Legends",
      total: "Rp 20.000",
    });
    expect(out).toBe("Order INV-001 (Arena Legends) total Rp 20.000 ref=");
  });

  it("wraps notification HTML safely escaping entities", () => {
    const html = wrapNotificationHtml("id", "Judul <Test>", "Baris 1 & 2\nBaris <script>");
    expect(html).toContain('<html lang="id">');
    expect(html).toContain("Judul &#60;Test&#62;");
    expect(html).toContain("Baris &#60;script&#62;");
    expect(html).not.toContain("<script>");
  });

  it("masks email recipients cleanly", () => {
    expect(maskEmailRecipient("raka@rusydani.demo")).toBe("ra***@rusydani.demo");
    expect(maskEmailRecipient("a@b.id")).toBe("***");
  });

  it("returns NOT_CONFIGURED when WA_PROVIDER_URL is unset", async () => {
    delete process.env.WA_PROVIDER_URL;
    const res = await sendWhatsappMessage({ to: "6281234567890", text: "Halo" });
    expect(res).toEqual({
      ok: false,
      status: "NOT_CONFIGURED",
      error: "WA_PROVIDER_NOT_CONFIGURED",
    });
  });
});

describe("Review author masking", () => {
  it("masks named buyers and falls back to masked phone for guests", () => {
    expect(maskReviewerName("Raka Pratama", "6281234567890")).toBe("Ra***a");
    expect(maskReviewerName("Al", "6281234567890")).toBe("A***");
    expect(maskReviewerName("", "6281234567890")).toBe("Buyer ••••90");
    expect(maskReviewerName("", "")).toBe("Buyer ***");
  });
});
