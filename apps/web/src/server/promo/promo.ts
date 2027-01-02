import "server-only";

import { phoneLookupHash } from "@/lib/pii/crypto";
import { Prisma } from "@/generated/prisma/client";
import type { PriceTier } from "@/generated/prisma/enums";
import { computePromoDiscount } from "@/lib/checkout/totals";

import { db, type Tx } from "../db";

type DbOrTx = Pick<
  typeof db,
  "promoCode" | "promoRedemption" | "order" | "user" | "$queryRaw" | "$executeRaw"
>;

export type PromoErrorCode =
  | "NOT_FOUND"
  | "INACTIVE"
  | "NOT_STARTED"
  | "EXPIRED"
  | "QUOTA_EXHAUSTED"
  | "USER_QUOTA_EXHAUSTED"
  | "MIN_SUBTOTAL"
  | "INVALID_SCOPE"
  | "NEW_USER_ONLY"
  | "NOT_COMBINABLE_WITH_FLASH_SALE";

export type PromoScope = {
  categoryIds?: string[];
  gameIds?: string[];
  skuIds?: string[];
  methodCodes?: string[];
  tiers?: PriceTier[];
};

export type PromoQuoteResult =
  | {
      ok: true;
      promoId: string;
      code: string;
      type: "PERCENT" | "FLAT";
      value: bigint;
      maxDiscount: bigint;
      discount: bigint;
      description: { id: string; en: string };
      allowWithFlashSale: boolean;
    }
  | { ok: false; code: PromoErrorCode; minSubtotal?: bigint };

function safeSchema(): string {
  const schema = process.env.DATABASE_SCHEMA || "public";
  if (!/^[a-zA-Z0-9_]+$/.test(schema)) throw new Error("DATABASE_SCHEMA tidak valid");
  return schema;
}

export function normalizePromoCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function readPromoScope(json: unknown): PromoScope {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return {};
  const obj = json as Record<string, unknown>;
  const list = (k: string) =>
    Array.isArray(obj[k])
      ? (obj[k] as unknown[]).filter((x): x is string => typeof x === "string")
      : undefined;
  return {
    categoryIds: list("categoryIds"),
    gameIds: list("gameIds"),
    skuIds: list("skuIds"),
    methodCodes: list("methodCodes"),
    tiers: list("tiers") as PriceTier[] | undefined,
  };
}

export function promoUserKey(userId?: string, phone?: string, email?: string): string | null {
  if (userId) return `user:${userId}`;
  // R12: nomor HP tidak disimpan polos — kunci memakai sidik HMAC.
  if (phone && phone.trim()) return `wa:${phoneLookupHash(phone)}`;
  // WhatsApp opsional untuk tamu → batas per pengguna memakai email.
  if (email && email.trim()) return `email:${email.trim().toLowerCase()}`;
  return null;
}

/** Semua pesanan pembeli yang sama: akun, nomor WhatsApp, atau email (form maupun akunnya). */
async function buyerOrders(
  client: DbOrTx,
  input: { userId?: string; phone?: string; email?: string },
): Promise<Prisma.OrderWhereInput[]> {
  const user = input.userId
    ? await client.user.findUnique({
        where: { id: input.userId },
        select: { email: true, phone: true },
      })
    : null;
  const phones = [input.phone, user?.phone].map((v) => v?.trim()).filter(Boolean) as string[];
  const emails = [input.email, user?.email].map((v) => v?.trim()).filter(Boolean) as string[];
  return [
    ...(input.userId ? [{ userId: input.userId }] : []),
    ...[...new Set(phones)].map((phone) => ({ phoneHash: phoneLookupHash(phone) })),
    ...[...new Set(emails)].map((email) => ({
      email: { equals: email, mode: "insensitive" as const },
    })),
  ];
}

/** Validasi aturan PRD §7.7 & hitung diskon promo (dipakai pratinjau checkout & saat createOrder). */
export async function validateAndQuotePromo(
  client: DbOrTx,
  input: {
    code: string;
    subtotal: bigint;
    categoryId: string;
    gameId: string;
    skuId: string;
    methodCode?: string;
    tier: PriceTier;
    userId?: string;
    phone?: string;
    email?: string;
    hasFlashSale: boolean;
    now?: Date;
  },
): Promise<PromoQuoteResult> {
  const code = normalizePromoCode(input.code);
  if (!code) return { ok: false, code: "NOT_FOUND" };

  const promo = await client.promoCode.findUnique({ where: { code } });
  if (!promo) return { ok: false, code: "NOT_FOUND" };
  if (!promo.active) return { ok: false, code: "INACTIVE" };

  const now = input.now ?? new Date();
  if (promo.startsAt && promo.startsAt > now) return { ok: false, code: "NOT_STARTED" };
  if (promo.endsAt && promo.endsAt <= now) return { ok: false, code: "EXPIRED" };

  if (input.hasFlashSale && !promo.allowWithFlashSale) {
    return { ok: false, code: "NOT_COMBINABLE_WITH_FLASH_SALE" };
  }
  if (promo.minSubtotal > 0n && input.subtotal < promo.minSubtotal) {
    return { ok: false, code: "MIN_SUBTOTAL", minSubtotal: promo.minSubtotal };
  }

  const scope = readPromoScope(promo.scope);
  if (scope.categoryIds?.length && !scope.categoryIds.includes(input.categoryId)) {
    return { ok: false, code: "INVALID_SCOPE" };
  }
  if (scope.gameIds?.length && !scope.gameIds.includes(input.gameId)) {
    return { ok: false, code: "INVALID_SCOPE" };
  }
  if (scope.skuIds?.length && !scope.skuIds.includes(input.skuId)) {
    return { ok: false, code: "INVALID_SCOPE" };
  }
  if (
    scope.methodCodes?.length &&
    input.methodCode &&
    !scope.methodCodes.includes(input.methodCode)
  ) {
    return { ok: false, code: "INVALID_SCOPE" };
  }
  if (scope.tiers?.length && !scope.tiers.includes(input.tier)) {
    return { ok: false, code: "INVALID_SCOPE" };
  }

  if (promo.quotaTotal > 0 && promo.quotaUsed >= promo.quotaTotal) {
    return { ok: false, code: "QUOTA_EXHAUSTED" };
  }

  const buyer = promo.newUserOnly || promo.quotaPerUser > 0 ? await buyerOrders(client, input) : [];

  if (promo.quotaPerUser > 0) {
    const uKey = promoUserKey(input.userId, input.phone, input.email);
    if (uKey) {
      const usedCount = await client.promoRedemption.count({
        where: {
          promoId: promo.id,
          // Keluar akun atau mengganti salah satu kontak tidak menambah jatah.
          OR: [{ userKey: uKey }, ...buyer.map((order) => ({ order }))],
          status: { in: ["RESERVED", "USED"] },
        },
      });
      if (usedCount >= promo.quotaPerUser) {
        return { ok: false, code: "USER_QUOTA_EXHAUSTED" };
      }
    }
  }

  if (promo.newUserOnly) {
    if (buyer.length > 0) {
      const priorCount = await client.order.count({
        where: {
          AND: [
            { OR: buyer },
            {
              OR: [
                { status: { in: ["PAID", "PROCESSING", "MANUAL_QUEUE", "ON_HOLD", "SUCCESS"] } },
                // Beberapa pesanan belum dibayar tidak boleh memakai promo yang sama sekaligus.
                {
                  status: "AWAITING_PAYMENT",
                  promoCodeId: promo.id,
                  promoRedemption: { status: { in: ["RESERVED", "USED"] } },
                },
              ],
            },
          ],
        },
      });
      if (priorCount > 0) return { ok: false, code: "NEW_USER_ONLY" };
    }
  }

  const discount = computePromoDiscount(
    { type: promo.type, value: promo.value, maxDiscount: promo.maxDiscount },
    input.subtotal,
  );

  return {
    ok: true,
    promoId: promo.id,
    code: promo.code,
    type: promo.type,
    value: promo.value,
    maxDiscount: promo.maxDiscount,
    discount,
    description: {
      id: promo.descriptionId,
      en: promo.descriptionEn || promo.descriptionId,
    },
    allowWithFlashSale: promo.allowWithFlashSale,
  };
}

/**
 * Kunci baris `PromoCode` dengan `FOR UPDATE`, verifikasi semua syarat + kuota paralel,
 * naikkan `quotaUsed` + buat `PromoRedemption(RESERVED)` di dalam transaksi pembuatan order.
 */
export async function reservePromoTx(
  tx: Tx,
  input: {
    orderId: string;
    code: string;
    subtotal: bigint;
    categoryId: string;
    gameId: string;
    skuId: string;
    methodCode: string;
    tier: PriceTier;
    userId?: string;
    phone: string;
    email?: string;
    hasFlashSale: boolean;
    now?: Date;
  },
): Promise<PromoQuoteResult> {
  const code = normalizePromoCode(input.code);
  const schema = safeSchema();
  const promoTable = Prisma.raw(`"${schema}"."PromoCode"`);

  // Kunci baris PromoCode terlebih dahulu agar 10 checkout paralel terurut rapi pada kuota.
  await tx.$queryRaw<{ id: string }[]>(
    Prisma.sql`SELECT "id" FROM ${promoTable} WHERE "code" = ${code} FOR UPDATE`,
  );

  const check = await validateAndQuotePromo(tx, input);
  if (!check.ok) return check;

  const updated = await tx.$executeRaw(
    Prisma.sql`UPDATE ${promoTable}
      SET "quotaUsed" = "quotaUsed" + 1, "updatedAt" = NOW()
      WHERE "id" = ${check.promoId} AND ("quotaTotal" = 0 OR "quotaUsed" < "quotaTotal")`,
  );
  if (updated === 0) {
    return { ok: false, code: "QUOTA_EXHAUSTED" };
  }

  const uKey =
    promoUserKey(input.userId, input.phone, input.email) ?? `wa:${phoneLookupHash(input.phone)}`;
  await tx.promoRedemption.create({
    data: {
      promoId: check.promoId,
      orderId: input.orderId,
      userKey: uKey,
      discountAmount: check.discount,
      status: "RESERVED",
    },
  });

  return check;
}

export async function markPromoUsedTx(tx: Tx, orderId: string): Promise<void> {
  await tx.promoRedemption.updateMany({
    where: { orderId, status: "RESERVED" },
    data: { status: "USED" },
  });
}

/**
 * Lepas kuota promo (jika RESERVED/USED → RELEASED) dan kuota flash sale secara idempoten
 * saat order kedaluwarsa, gagal charge gateway, atau direfund.
 */
export async function releasePromoAndFlashSaleTx(tx: Tx, orderId: string): Promise<void> {
  const schema = safeSchema();
  const promoTable = Prisma.raw(`"${schema}"."PromoCode"`);
  const fsTable = Prisma.raw(`"${schema}"."FlashSale"`);
  const orderTable = Prisma.raw(`"${schema}"."Order"`);

  const redemption = await tx.promoRedemption.findUnique({
    where: { orderId },
    select: { id: true, promoId: true, status: true },
  });
  if (redemption && redemption.status !== "RELEASED") {
    const upd = await tx.promoRedemption.updateMany({
      where: { id: redemption.id, status: { in: ["RESERVED", "USED"] } },
      data: { status: "RELEASED" },
    });
    if (upd.count > 0) {
      await tx.$executeRaw(
        Prisma.sql`UPDATE ${promoTable}
          SET "quotaUsed" = GREATEST(0, "quotaUsed" - 1), "updatedAt" = NOW()
          WHERE "id" = ${redemption.promoId}`,
      );
    }
  }

  // Lepas kuota flash sale tepat sekali menggunakan guard kolom `flashSaleReleased`.
  const releasedOrders = await tx.$queryRaw<{ flashSaleId: string | null }[]>(
    Prisma.sql`UPDATE ${orderTable}
      SET "flashSaleReleased" = true, "updatedAt" = NOW()
      WHERE "id" = ${orderId} AND "flashSaleId" IS NOT NULL AND "flashSaleReleased" = false
      RETURNING "flashSaleId"`,
  );
  const fsId = releasedOrders[0]?.flashSaleId;
  if (fsId) {
    await tx.$executeRaw(
      Prisma.sql`UPDATE ${fsTable}
        SET "sold" = GREATEST(0, "sold" - 1), "updatedAt" = NOW()
        WHERE "id" = ${fsId}`,
    );
  }
}

export async function listPublicPromos(now = new Date()) {
  const rows = await db.promoCode.findMany({
    where: {
      active: true,
      isPublic: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      ],
    },
    orderBy: [{ createdAt: "desc" }],
    take: 20,
  });

  return rows.filter((p) => p.quotaTotal === 0 || p.quotaUsed < p.quotaTotal);
}
