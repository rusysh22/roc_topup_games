import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { resolveAuthSecret } from "../../lib/auth/secret";

import type {
  ChargeInput,
  ChargeResult,
  GatewayStatusResult,
  PaymentGateway,
  VerifiedWebhookEvent,
} from "./types";

/**
 * Adapter payment gateway SANDBOX_FAKE (10 §1.2) — HANYA untuk pengembangan & pengujian
 * (tidak aktif di production). Mendukung QRIS, VA, E-Wallet, dan Gerai Retail tiruan serta
 * webhook bertanda tangan HMAC-SHA256 (`x-sandbox-signature`).
 */

function webhookSecret(): string {
  return process.env.SANDBOX_WEBHOOK_SECRET || `sandbox-wh:${resolveAuthSecret()}`;
}

export function signSandboxWebhook(rawBody: Buffer | string): string {
  return createHmac("sha256", webhookSecret()).update(rawBody).digest("hex");
}

function digitsFrom(seed: string, length: number): string {
  const hex = createHash("sha256").update(seed).digest("hex");
  let out = "";
  for (let i = 0; i < hex.length && out.length < length; i++) {
    out += String(parseInt(hex[i]!, 16) % 10);
  }
  return out.padEnd(length, "0").slice(0, length);
}

const webhookBodySchema = z.object({
  eventId: z.string().trim().min(1).max(128),
  gatewayRef: z.string().trim().min(1).max(128),
  status: z.enum(["PAID", "EXPIRED", "FAILED"]),
  paidAmount: z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative()]),
  paidAt: z.string().datetime().optional(),
});

const statusOverrides = new Map<string, GatewayStatusResult>();

/** Hanya untuk pengujian rekonsiliasi `getStatus`. */
export function setSandboxGatewayStatus(gatewayRef: string, result: GatewayStatusResult | null) {
  if (result === null) statusOverrides.delete(gatewayRef);
  else statusOverrides.set(gatewayRef, result);
}

export const sandboxFakeGateway: PaymentGateway = {
  code: "SANDBOX_FAKE",
  sandbox: true,

  async createCharge(input: ChargeInput): Promise<ChargeResult> {
    const gatewayRef = `SBX-${input.invoice}`;
    const result: ChargeResult = {
      gatewayRef,
      expiresAt: input.expiresAt,
      payload: {
        sandbox: true,
        methodCode: input.methodCode,
        methodGroup: input.methodGroup,
        amount: input.amount.toString(),
      },
    };
    if (input.methodGroup === "QRIS") {
      result.qrString = `00020101021226580016ID.CO.SANDBOX.WWW0215${input.invoice}540${input.amount.toString()}5802ID5915RUSYDANI_SANDBOX6304ABCD`;
    } else if (input.methodGroup === "EWALLET") {
      result.qrString = `00020101021226580016ID.CO.SANDBOX.EWL0215${input.invoice}540${input.amount.toString()}5802ID`;
      result.deeplink = `sandbox://pay/${encodeURIComponent(input.invoice)}?method=${encodeURIComponent(input.methodCode)}`;
    } else if (input.methodGroup === "VA") {
      result.vaNumber = `8808${digitsFrom(input.invoice, 12)}`;
    } else if (input.methodGroup === "RETAIL") {
      result.payCode = `RD${digitsFrom(input.invoice, 10)}`;
    }
    return result;
  },

  async getStatus(gatewayRef: string): Promise<GatewayStatusResult> {
    return statusOverrides.get(gatewayRef) ?? { status: "PENDING" };
  },

  async verifyWebhook(rawBody: Buffer, headers: Headers): Promise<VerifiedWebhookEvent | null> {
    const sig = headers.get("x-sandbox-signature")?.trim() ?? "";
    if (!/^[0-9a-f]{64}$/i.test(sig)) return null;
    const expected = signSandboxWebhook(rawBody);
    const a = Buffer.from(sig.toLowerCase(), "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

    let json: unknown;
    try {
      json = JSON.parse(rawBody.toString("utf8"));
    } catch {
      return null;
    }
    const parsed = webhookBodySchema.safeParse(json);
    if (!parsed.success) return null;

    const paidAmount = BigInt(parsed.data.paidAmount);
    const paidAt = parsed.data.paidAt ? new Date(parsed.data.paidAt) : new Date();
    return {
      eventId: parsed.data.eventId,
      gatewayRef: parsed.data.gatewayRef,
      status: parsed.data.status,
      paidAmount,
      paidAt,
      rawSummary: {
        sandbox: true,
        eventId: parsed.data.eventId,
        gatewayRef: parsed.data.gatewayRef,
        status: parsed.data.status,
        paidAmount: paidAmount.toString(),
      },
    };
  },
};
