import "server-only";

import { randomBytes, timingSafeEqual } from "node:crypto";

import type { OrderStatus } from "@/generated/prisma/enums";

import { decryptPii, encryptPii } from "@/lib/pii/crypto";
import { API_KEY_PREFIX, hashApiKey, readApiKey, signCallback } from "@/lib/reseller/api-utils";

import { db } from "../db";
import { rateLimit } from "../rate-limit";

/**
 * API reseller (OI-21, D-042). Kunci API per akun tier PRO:
 * - Kunci `rdk_<43 karakter>` hanya ditampilkan sekali; DB menyimpan SHA-256 + prefix.
 * - Opsional whitelist IP; batas 60 request/menit per kunci.
 * - Pembayaran order API selalu memotong saldo (tanpa captcha & PIN: kunci API = autentikasi).
 * - Callback status final (SUCCESS/FAILED/REFUNDED) ditandatangani HMAC-SHA256.
 */

export const API_RATE_PER_MIN = 60;
/** Status yang memicu callback ke sistem reseller. */
export const CALLBACK_STATUSES: readonly OrderStatus[] = ["SUCCESS", "FAILED", "REFUNDED"];
export const CALLBACK_MAX_ATTEMPTS = 5;

export type ApiKeyError = "NOT_RESELLER" | "EMAIL_NOT_VERIFIED";

/** Buat / buat ulang kunci (kunci lama langsung tidak berlaku). Mengembalikan kunci polos sekali. */
export async function issueApiKey(
  userId: string,
): Promise<{ ok: true; key: string; callbackSecret: string } | { ok: false; error: ApiKeyError }> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { tier: true, emailVerified: true },
  });
  if (!user || user.tier !== "RESELLER") return { ok: false, error: "NOT_RESELLER" };
  if (!user.emailVerified) return { ok: false, error: "EMAIL_NOT_VERIFIED" };
  const key = `${API_KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
  const callbackSecret = randomBytes(24).toString("base64url");
  await db.resellerApiKey.upsert({
    where: { userId },
    create: {
      userId,
      keyPrefix: key.slice(0, 12),
      keyHash: hashApiKey(key),
      callbackSecret: encryptPii(callbackSecret),
    },
    update: {
      keyPrefix: key.slice(0, 12),
      keyHash: hashApiKey(key),
      callbackSecret: encryptPii(callbackSecret),
      lastUsedAt: null,
    },
  });
  return { ok: true, key, callbackSecret };
}

export async function updateApiSettings(
  userId: string,
  input: { ipWhitelist: string[]; callbackUrl: string },
): Promise<boolean> {
  const res = await db.resellerApiKey.updateMany({
    where: { userId },
    data: { ipWhitelist: input.ipWhitelist, callbackUrl: input.callbackUrl },
  });
  return res.count === 1;
}

export async function revokeApiKey(userId: string): Promise<void> {
  await db.resellerApiKey.deleteMany({ where: { userId } });
}

export type ApiCaller = {
  userId: string;
  email: string;
  phone: string;
  keyId: string;
};

export type ApiAuthResult =
  | { ok: true; caller: ApiCaller }
  | {
      ok: false;
      status: 401 | 403 | 429;
      code: "UNAUTHORIZED" | "IP_NOT_ALLOWED" | "NOT_RESELLER" | "RATE_LIMITED";
      retryAfter?: number;
    };

export async function authenticateApi(headers: Headers, ip: string): Promise<ApiAuthResult> {
  const key = readApiKey(headers);
  if (!key.startsWith(API_KEY_PREFIX) || key.length < 20 || key.length > 100) {
    return { ok: false, status: 401, code: "UNAUTHORIZED" };
  }
  const hash = hashApiKey(key);
  const row = await db.resellerApiKey.findUnique({
    where: { keyHash: hash },
    include: { user: { select: { id: true, email: true, phone: true, tier: true } } },
  });
  // Bandingkan waktu-konstan agar tidak bocor lewat timing (lookup unik sudah berbasis hash).
  if (!row || !timingSafeEqual(Buffer.from(row.keyHash), Buffer.from(hash))) {
    return { ok: false, status: 401, code: "UNAUTHORIZED" };
  }
  if (row.user.tier !== "RESELLER") return { ok: false, status: 403, code: "NOT_RESELLER" };
  if (row.ipWhitelist.length > 0 && !row.ipWhitelist.includes(ip)) {
    return { ok: false, status: 403, code: "IP_NOT_ALLOWED" };
  }
  const limited = rateLimit(`api:key:${row.id}`, API_RATE_PER_MIN, 60_000);
  if (!limited.ok) {
    return { ok: false, status: 429, code: "RATE_LIMITED", retryAfter: limited.retryAfterSec };
  }
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    await db.resellerApiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  }
  return {
    ok: true,
    caller: { userId: row.user.id, email: row.user.email, phone: row.user.phone, keyId: row.id },
  };
}

/** Bentuk order untuk respons API & callback (tanpa data internal seperti biaya modal). */
export async function apiOrderView(where: { id: string } | { invoice: string; userId: string }) {
  const order = await db.order.findFirst({
    where: "id" in where ? { id: where.id } : { invoice: where.invoice, userId: where.userId },
    select: {
      invoice: true,
      externalRef: true,
      status: true,
      total: true,
      createdAt: true,
      completedAt: true,
      lines: {
        take: 1,
        select: {
          nickname: true,
          sku: { select: { code: true } },
          game: { select: { slug: true } },
          fulfillments: {
            where: { status: "SUCCESS" },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { serial: true },
          },
        },
      },
    },
  });
  if (!order) return null;
  const line = order.lines[0];
  return {
    invoice: order.invoice,
    ref_id: order.externalRef,
    status: order.status,
    game: line?.game.slug ?? null,
    sku: line?.sku.code ?? null,
    nickname: line?.nickname || null,
    serial_number: line?.fulfillments[0]?.serial || null,
    total: order.total.toString(),
    created_at: order.createdAt.toISOString(),
    completed_at: order.completedAt?.toISOString() ?? null,
  };
}

/**
 * Kirim callback reseller (job outbox `reseller-callback`). Melempar error bila gagal agar
 * dispatcher menjadwalkan ulang dengan backoff.
 */
export async function deliverResellerCallback(
  orderId: string,
  fetchFn: typeof fetch = fetch,
): Promise<"sent" | "skipped"> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { channel: true, user: { select: { resellerApiKey: true } } },
  });
  const cfg = order?.user?.resellerApiKey;
  if (!order || order.channel !== "API" || !cfg?.callbackUrl) return "skipped";
  const view = await apiOrderView({ id: orderId });
  if (!view) return "skipped";
  const body = JSON.stringify({ event: "order.status", data: view });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const res = await fetchFn(cfg.callbackUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-rd-timestamp": timestamp,
      "x-rd-signature": signCallback(decryptPii(cfg.callbackSecret), timestamp, body),
      "user-agent": "MapleTopUp-Callback/1",
    },
    body,
    redirect: "manual",
    signal: AbortSignal.timeout(8_000),
  });
  if (res.status < 200 || res.status >= 300) throw new Error(`callback HTTP ${res.status}`);
  return "sent";
}
