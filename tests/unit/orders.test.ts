import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ALLOWED_TRANSITIONS, maskPhone } from "../../apps/web/src/lib/orders/rules";
import { verifyTurnstile } from "../../apps/web/src/server/fraud/turnstile";
import {
  deriveOrderToken,
  hashOrderToken,
  verifyOrderToken,
} from "../../apps/web/src/server/orders/tokens";
import {
  sandboxFakeGateway,
  signSandboxWebhook,
} from "../../apps/web/src/server/payments/sandbox-fake";

describe("order tokens", () => {
  it("menurunkan token 32 byte deterministik dan memverifikasi dengan timingSafeEqual", () => {
    const t1 = deriveOrderToken("idem-key-0123456789");
    const t2 = deriveOrderToken("idem-key-0123456789");
    const t3 = deriveOrderToken("idem-key-abcdefghij");
    expect(t1).toHaveLength(64);
    expect(t1).toBe(t2);
    expect(t1).not.toBe(t3);

    const h = hashOrderToken(t1);
    expect(verifyOrderToken(t1, h)).toBe(true);
    expect(verifyOrderToken(t3, h)).toBe(false);
    expect(verifyOrderToken("", h)).toBe(false);
    expect(verifyOrderToken(t1, "bad-hash")).toBe(false);
  });
});

describe("order state machine transitions", () => {
  it("mengizinkan jalur normal dan melarang transisi dari status terminal", () => {
    expect(ALLOWED_TRANSITIONS.AWAITING_PAYMENT).toContain("PAID");
    expect(ALLOWED_TRANSITIONS.AWAITING_PAYMENT).toContain("ON_HOLD");
    expect(ALLOWED_TRANSITIONS.AWAITING_PAYMENT).toContain("EXPIRED");
    expect(ALLOWED_TRANSITIONS.PAID).toContain("PROCESSING");
    // Selesai hanya bisa menjadi refund (pengajuan disetujui, D-068), tidak pernah gagal/diproses ulang.
    expect(ALLOWED_TRANSITIONS.SUCCESS).toEqual(["REFUNDED"]);
    expect(ALLOWED_TRANSITIONS.EXPIRED).toEqual([]);
    expect(ALLOWED_TRANSITIONS.CANCELLED).toEqual([]);
    expect(ALLOWED_TRANSITIONS.REFUNDED).toEqual([]);
  });
});

describe("SANDBOX_FAKE payment gateway", () => {
  it("membuat instruksi sesuai grup metode bayar", async () => {
    const exp = new Date(Date.now() + 3600_000);
    const qris = await sandboxFakeGateway.createCharge({
      orderId: "o1",
      invoice: "INV-2612180001",
      amount: 46_927n,
      methodCode: "QRIS",
      methodGroup: "QRIS",
      expiresAt: exp,
      customer: { phone: "6281234567890" },
    });
    expect(qris.gatewayRef).toBe("SBX-INV-2612180001");
    expect(qris.qrString).toContain("INV-2612180001");

    const va = await sandboxFakeGateway.createCharge({
      orderId: "o2",
      invoice: "INV-2612180002",
      amount: 50_000n,
      methodCode: "BCA_VA",
      methodGroup: "VA",
      expiresAt: exp,
      customer: { phone: "6281234567890" },
    });
    expect(va.vaNumber).toMatch(/^8808\d{12}$/);

    const retail = await sandboxFakeGateway.createCharge({
      orderId: "o3",
      invoice: "INV-2612180003",
      amount: 50_000n,
      methodCode: "ALFAMART",
      methodGroup: "RETAIL",
      expiresAt: exp,
      customer: { phone: "6281234567890" },
    });
    expect(retail.payCode).toMatch(/^RD\d{10}$/);
  });

  it("memverifikasi HMAC signature webhook dan menolak signature palsu", async () => {
    const body = Buffer.from(
      JSON.stringify({
        eventId: "evt-1",
        gatewayRef: "SBX-INV-1",
        status: "PAID",
        paidAmount: "46927",
      }),
      "utf8",
    );
    const validHeaders = new Headers({ "x-sandbox-signature": signSandboxWebhook(body) });
    const parsed = await sandboxFakeGateway.verifyWebhook(body, validHeaders);
    expect(parsed?.eventId).toBe("evt-1");
    expect(parsed?.paidAmount).toBe(46_927n);

    const badSig = new Headers({ "x-sandbox-signature": "0".repeat(64) });
    expect(await sandboxFakeGateway.verifyWebhook(body, badSig)).toBeNull();
    expect(await sandboxFakeGateway.verifyWebhook(body, new Headers())).toBeNull();
  });
});

describe("Turnstile & masking helpers", () => {
  it("Turnstile bypass saat TURNSTILE_SECRET kosong dan memverifikasi saat diisi", async () => {
    const prev = process.env.TURNSTILE_SECRET;
    delete process.env.TURNSTILE_SECRET;
    expect(await verifyTurnstile(undefined, "127.0.0.1")).toEqual({
      ok: true,
      configured: false,
    });

    process.env.TURNSTILE_SECRET = "secret-key";
    expect(await verifyTurnstile("", "127.0.0.1")).toEqual({
      ok: false,
      code: "CAPTCHA_REQUIRED",
    });

    const okFetch = vi.fn(async () => new Response(JSON.stringify({ success: true })));
    expect(await verifyTurnstile("tok", "1.2.3.4", okFetch as unknown as typeof fetch)).toEqual({
      ok: true,
      configured: true,
    });

    const failFetch = vi.fn(async () => new Response(JSON.stringify({ success: false })));
    expect(await verifyTurnstile("tok", "1.2.3.4", failFetch as unknown as typeof fetch)).toEqual({
      ok: false,
      code: "CAPTCHA_FAILED",
    });

    if (prev !== undefined) process.env.TURNSTILE_SECRET = prev;
    else delete process.env.TURNSTILE_SECRET;
  });

  it("maskPhone menyembunyikan digit tengah nomor WA", () => {
    expect(maskPhone("6281234567890")).toBe("6281•••7890");
    expect(maskPhone("12345")).toBe("••••");
  });
});
