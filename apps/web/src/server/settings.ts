import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "./audit";
import { db } from "./db";
import { assertCan } from "./policy";
import { activeEffect, isStoreEffect, type StoreEffect } from "@/lib/store-effects";
import { DEFAULT_STORE_FONT, toStoreFont, type StoreFont } from "@/lib/store-fonts";

export type ResellerMode = "FEE" | "MANUAL";

export type StoreSettings = {
  walletTopupMin: bigint;
  walletTopupMax: bigint;
  csRefundThreshold: bigint;
  autoRefundFailed: boolean;
  pointsEarnEnabled: boolean;
  pointsRedeemMaxBp: number;
  pointsValueIdr: number;
  pointsExpireMonths: number;
  resellerMode: ResellerMode;
  resellerActivationFee: bigint;
  fraudNewAccountThreshold: bigint;
  homeTrustMinTransactions: number;
  /** Efek dekoratif toko (D-048) + tanggal mati otomatis (YYYY-MM-DD, kosong = tanpa batas). */
  storeEffect: StoreEffect;
  storeEffectUntil: string;
  /** Font tampilan seluruh situs (D-067). */
  storeFont: StoreFont;
};

function asBigInt(v: unknown, fallback: bigint): bigint {
  if (typeof v === "bigint") return v >= 0n ? v : fallback;
  if (typeof v === "number" && Number.isFinite(v) && v >= 0) return BigInt(Math.trunc(v));
  if (typeof v === "string" && /^\d+$/.test(v.trim())) return BigInt(v.trim());
  return fallback;
}

function asInt(v: unknown, fallback: number, min = 0, max = 100_000): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return fallback;
  const t = Math.trunc(n);
  return t >= min && t <= max ? t : fallback;
}

function asBool(v: unknown, fallback: boolean): boolean {
  if (typeof v === "boolean") return v;
  if (v === "true" || v === "1" || v === "on") return true;
  if (v === "false" || v === "0") return false;
  return fallback;
}

const KEYS = [
  "wallet.topupMin",
  "wallet.topupMax",
  "wallet.csRefundThreshold",
  "wallet.autoRefundFailed",
  "points.earnEnabled",
  "points.redeemMaxBp",
  "points.valueIdr",
  "points.expireMonths",
  "reseller.mode",
  "reseller.activationFee",
  "fraud.newAccountThreshold",
  "home.trustMinTransactions",
  "appearance.effect",
  "appearance.effectUntil",
  "appearance.font",
] as const;

export async function getStoreSettings(
  client: Pick<typeof db, "setting"> = db,
): Promise<StoreSettings> {
  const rows = await client.setting.findMany({ where: { key: { in: [...KEYS] } } });
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const rawMode = map.get("reseller.mode");

  return {
    walletTopupMin: asBigInt(map.get("wallet.topupMin"), 10_000n),
    walletTopupMax: asBigInt(map.get("wallet.topupMax"), 10_000_000n),
    csRefundThreshold: asBigInt(map.get("wallet.csRefundThreshold"), 100_000n),
    autoRefundFailed: asBool(map.get("wallet.autoRefundFailed"), true),
    pointsEarnEnabled: asBool(map.get("points.earnEnabled"), true),
    pointsRedeemMaxBp: asInt(map.get("points.redeemMaxBp"), 5000, 0, 10_000),
    pointsValueIdr: asInt(map.get("points.valueIdr"), 1, 1, 10_000),
    pointsExpireMonths: asInt(map.get("points.expireMonths"), 12, 1, 60),
    resellerMode: rawMode === "MANUAL" ? "MANUAL" : "FEE",
    resellerActivationFee: asBigInt(map.get("reseller.activationFee"), 100_000n),
    fraudNewAccountThreshold: asBigInt(map.get("fraud.newAccountThreshold"), 1_000_000n),
    homeTrustMinTransactions: asInt(map.get("home.trustMinTransactions"), 5, 1, 100_000),
    storeEffect: isStoreEffect(map.get("appearance.effect"))
      ? (map.get("appearance.effect") as StoreEffect)
      : "none",
    storeEffectUntil: asDate(map.get("appearance.effectUntil")),
    storeFont: toStoreFont(map.get("appearance.font")),
  };
}

function asDate(v: unknown): string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
}

/** Efek toko yang berlaku SEKARANG (tanggal mati sudah diperhitungkan). Gagal baca → tanpa efek. */
export async function getActiveStoreEffect(): Promise<StoreEffect> {
  try {
    const rows = await db.setting.findMany({
      where: { key: { in: ["appearance.effect", "appearance.effectUntil"] } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const effect = map.get("appearance.effect");
    return activeEffect(
      isStoreEffect(effect) ? effect : "none",
      asDate(map.get("appearance.effectUntil")),
    );
  } catch {
    return "none";
  }
}

/** Font tampilan untuk `<html data-font>`. Gagal baca → font bawaan. */
export async function getStoreFont(): Promise<StoreFont> {
  try {
    const row = await db.setting.findUnique({ where: { key: "appearance.font" } });
    return toStoreFont(row?.value);
  } catch {
    return DEFAULT_STORE_FONT;
  }
}

export async function updateBatch07Settings(
  actor: Actor,
  input: Partial<{
    resellerMode: ResellerMode;
    resellerActivationFee: bigint;
    autoRefundFailed: boolean;
    csRefundThreshold: bigint;
    pointsEarnEnabled: boolean;
    pointsRedeemMaxBp: number;
    fraudNewAccountThreshold: bigint;
    homeTrustMinTransactions: number;
    storeEffect: StoreEffect;
    storeEffectUntil: string;
    storeFont: StoreFont;
  }>,
): Promise<void> {
  assertCan(actor.role, "cms.users.manage");
  const updates: [string, Prisma.InputJsonValue][] = [];
  if (input.resellerMode) updates.push(["reseller.mode", input.resellerMode]);
  if (input.resellerActivationFee !== undefined) {
    updates.push(["reseller.activationFee", input.resellerActivationFee.toString()]);
  }
  if (input.autoRefundFailed !== undefined) {
    updates.push(["wallet.autoRefundFailed", input.autoRefundFailed]);
  }
  if (input.csRefundThreshold !== undefined) {
    updates.push(["wallet.csRefundThreshold", input.csRefundThreshold.toString()]);
  }
  if (input.pointsEarnEnabled !== undefined) {
    updates.push(["points.earnEnabled", input.pointsEarnEnabled]);
  }
  if (input.pointsRedeemMaxBp !== undefined) {
    updates.push(["points.redeemMaxBp", Math.max(0, Math.min(10_000, input.pointsRedeemMaxBp))]);
  }
  if (input.fraudNewAccountThreshold !== undefined) {
    updates.push(["fraud.newAccountThreshold", input.fraudNewAccountThreshold.toString()]);
  }
  if (input.homeTrustMinTransactions !== undefined) {
    updates.push([
      "home.trustMinTransactions",
      Math.max(1, Math.min(100_000, input.homeTrustMinTransactions)),
    ]);
  }

  if (input.storeEffect !== undefined) updates.push(["appearance.effect", input.storeEffect]);
  if (input.storeEffectUntil !== undefined) {
    updates.push(["appearance.effectUntil", asDate(input.storeEffectUntil)]);
  }

  if (input.storeFont !== undefined) updates.push(["appearance.font", input.storeFont]);

  await db.$transaction(async (tx) => {
    for (const [key, value] of updates) {
      await tx.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
    }
    await writeAudit(tx, actor, {
      action: "update",
      entity: "Setting",
      entityId: "batch07",
      after: Object.fromEntries(updates),
    });
  });
}
