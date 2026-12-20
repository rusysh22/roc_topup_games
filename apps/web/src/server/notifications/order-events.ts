import "server-only";

import type { Locale } from "@/i18n/config";
import { formatMoney } from "@/lib/format";

import type { Tx } from "../db";

import { enqueueNotificationTx } from "./service";
import type { NotificationEventName, NotificationVars } from "./templates";

function siteOrigin(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

/**
 * Bangun variabel notifikasi standar PRD §6.9 untuk sebuah `Order` dan masukkan ke OutboxJob.
 */
export async function enqueueOrderNotificationTx(
  tx: Tx,
  input: {
    orderId: string;
    event: Exclude<NotificationEventName, "WALLET_MOVEMENT">;
    jobKey: string;
    token?: string;
    extraVars?: NotificationVars;
    runAt?: Date;
  },
): Promise<void> {
  const order = await tx.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      invoice: true,
      status: true,
      locale: true,
      userId: true,
      phone: true,
      email: true,
      total: true,
      user: { select: { email: true } },
      lines: {
        take: 1,
        select: {
          gameNameId: true,
          gameNameEn: true,
          skuNameId: true,
          skuNameEn: true,
          nickname: true,
          fulfillments: {
            where: { status: "SUCCESS" },
            take: 1,
            select: { serial: true },
          },
        },
      },
    },
  });
  if (!order) return;

  const locale: Locale = order.locale === "en" ? "en" : "id";
  const line = order.lines[0];
  const game = (locale === "en" && line?.gameNameEn ? line.gameNameEn : line?.gameNameId) ?? "";
  const item = (locale === "en" && line?.skuNameEn ? line.skuNameEn : line?.skuNameId) ?? "";
  const payPath = input.token
    ? `/${locale}/order/${order.invoice}?t=${encodeURIComponent(input.token)}`
    : `/${locale}/track?invoice=${encodeURIComponent(order.invoice)}`;

  await enqueueNotificationTx(tx, {
    jobKey: input.jobKey,
    event: input.event,
    orderId: order.id,
    userId: order.userId,
    phone: order.phone,
    email: order.email || order.user?.email || "",
    locale,
    runAt: input.runAt,
    vars: {
      invoice: order.invoice,
      nickname: line?.nickname || "-",
      game,
      item,
      total: formatMoney(order.total, locale),
      payUrl: `${siteOrigin()}${payPath}`,
      serial: line?.fulfillments[0]?.serial || "-",
      status: order.status,
      ...input.extraVars,
    },
  });
}

/**
 * Masukkan notifikasi mutasi saldo (`WALLET_MOVEMENT`) ke OutboxJob di dalam transaksi DB.
 */
export async function enqueueWalletNotificationTx(
  tx: Tx,
  input: {
    userId: string;
    jobKey: string;
    status: string;
    amount: bigint;
    balanceAfter: bigint;
  },
): Promise<void> {
  const user = await tx.user.findUnique({
    where: { id: input.userId },
    select: { id: true, email: true, phone: true, locale: true },
  });
  if (!user) return;
  const locale: Locale = user.locale === "en" ? "en" : "id";
  await enqueueNotificationTx(tx, {
    jobKey: input.jobKey,
    event: "WALLET_MOVEMENT",
    userId: user.id,
    email: user.email,
    phone: user.phone,
    locale,
    vars: {
      status: input.status,
      amount: formatMoney(input.amount, locale),
      balance: formatMoney(input.balanceAfter, locale),
    },
  });
}
