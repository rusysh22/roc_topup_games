import "server-only";

import type { OrderStatus, PaymentGroup, PaymentStatus } from "@/generated/prisma/enums";
import type { L10n } from "@/components/store/types";

import { db } from "../db";

import { verifyOrderToken } from "./tokens";

export type PublicOrderView = {
  invoice: string;
  status: OrderStatus;
  locale: string;
  gameSlug: string;
  gameName: L10n;
  skuName: L10n;
  qty: number;
  accountSummary: string;
  nickname: string;
  subtotal: string;
  fee: string;
  promoDiscount: string;
  total: string;
  expiresAt: string;
  paidAt: string | null;
  completedAt: string | null;
  createdAt: string;
  payment: {
    methodCode: string;
    methodName: L10n;
    group: PaymentGroup;
    gateway: string;
    status: PaymentStatus;
    qrString: string;
    vaNumber: string;
    payCode: string;
    deeplink: string;
    expiresAt: string;
  } | null;
};

function formatAccountSummary(accountData: unknown): string {
  if (typeof accountData !== "object" || accountData === null || Array.isArray(accountData)) {
    return "";
  }
  const vals = Object.values(accountData).filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0,
  );
  if (vals.length === 0) return "";
  return vals.length === 1 ? vals[0]! : `${vals[0]} (${vals.slice(1).join(" / ")})`;
}

/**
 * Baca data publik halaman `/order/[invoice]?t=` (02 PAY-01).
 * Hanya mengembalikan data jika `token` cocok dengan `publicTokenHash` (timing-safe).
 */
export async function getPublicOrderByInvoiceAndToken(
  invoice: string,
  token: string,
): Promise<PublicOrderView | null> {
  if (!invoice || !token) return null;
  const order = await db.order.findUnique({
    where: { invoice },
    include: {
      lines: {
        take: 1,
        include: { game: { select: { slug: true } } },
      },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { method: { select: { nameId: true, nameEn: true } } },
      },
    },
  });
  if (!order) return null;
  if (!verifyOrderToken(token, order.publicTokenHash)) return null;

  const line = order.lines[0];
  const pay = order.payments[0];
  return {
    invoice: order.invoice,
    status: order.status,
    locale: order.locale,
    gameSlug: line?.game.slug ?? "",
    gameName: {
      id: line?.gameNameId ?? "",
      en: line?.gameNameEn || line?.gameNameId || "",
    },
    skuName: {
      id: line?.skuNameId ?? "",
      en: line?.skuNameEn || line?.skuNameId || "",
    },
    qty: line?.qty ?? 1,
    accountSummary: formatAccountSummary(line?.accountData),
    nickname: line?.nickname ?? "",
    subtotal: order.subtotal.toString(),
    fee: order.fee.toString(),
    promoDiscount: order.promoDiscount.toString(),
    total: order.total.toString(),
    expiresAt: order.expiresAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    completedAt: order.completedAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    payment: pay
      ? {
          methodCode: pay.methodCode,
          methodName: {
            id: pay.method.nameId,
            en: pay.method.nameEn || pay.method.nameId,
          },
          group: pay.methodGroup,
          gateway: pay.gateway,
          status: pay.status,
          qrString: pay.qrString,
          vaNumber: pay.vaNumber,
          payCode: pay.payCode,
          deeplink: pay.deeplink,
          expiresAt: pay.expiresAt.toISOString(),
        }
      : null,
  };
}
