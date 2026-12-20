import "server-only";

import type { BlacklistKind } from "../../generated/prisma/enums";
import { normalizeWhatsApp } from "../../lib/checkout/account";

import type { db, Tx } from "../db";

export function normalizeBlacklistValue(kind: BlacklistKind, raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  if (kind === "PHONE") return normalizeWhatsApp(s) ?? s.replace(/\D/g, "");
  if (kind === "EMAIL") return s.toLowerCase();
  if (kind === "IP") return s.toLowerCase();
  return s;
}

/** Cek apakah nomor WA, email, IP, atau ID game masuk daftar hitam aktif (PRD §7.8). */
export async function findBlacklistHit(
  client: Pick<typeof db, "blacklistEntry"> | Tx,
  input: {
    phone?: string;
    email?: string;
    ip?: string;
    account?: Record<string, string>;
  },
): Promise<{ kind: BlacklistKind; value: string } | null> {
  const checks: { kind: BlacklistKind; value: string }[] = [];

  const phone = input.phone ? normalizeBlacklistValue("PHONE", input.phone) : "";
  if (phone) checks.push({ kind: "PHONE", value: phone });

  const email = input.email ? normalizeBlacklistValue("EMAIL", input.email) : "";
  if (email) checks.push({ kind: "EMAIL", value: email });

  const ip = input.ip ? normalizeBlacklistValue("IP", input.ip) : "";
  if (ip) checks.push({ kind: "IP", value: ip });

  if (input.account) {
    const vals = Object.values(input.account)
      .map((v) => v.trim())
      .filter(Boolean);
    for (const v of vals) {
      checks.push({ kind: "GAME_ID", value: v });
    }
    if (vals.length > 1) {
      checks.push({ kind: "GAME_ID", value: vals.join("/") });
    }
  }

  if (checks.length === 0) return null;

  const hit = await client.blacklistEntry.findFirst({
    where: {
      active: true,
      OR: checks.map((c) => ({ kind: c.kind, value: c.value })),
    },
    select: { kind: true, value: true },
  });
  return hit;
}

/**
 * Aturan fraud PRD §7.8: order >= ambang dari pengguna baru (belum punya transaksi SUCCESS)
 * ditahan menjadi ON_HOLD sebelum dikirim ke supplier.
 */
export async function isNewAccountLargeOrder(
  client: Pick<typeof db, "order" | "user"> | Tx,
  input: {
    orderId: string;
    userId?: string | null;
    phone: string;
    total: bigint;
    threshold: bigint;
    now?: Date;
  },
): Promise<boolean> {
  if (input.threshold <= 0n || input.total < input.threshold) return false;

  const priorSuccess = await client.order.count({
    where: {
      id: { not: input.orderId },
      status: "SUCCESS",
      // Nomor kosong (WhatsApp opsional) tidak boleh mencocokkan semua pesanan tamu lain.
      ...(input.userId
        ? input.phone
          ? { OR: [{ userId: input.userId }, { phone: input.phone }] }
          : { userId: input.userId }
        : input.phone
          ? { phone: input.phone }
          : { id: "__none__" }),
    },
  });
  return priorSuccess === 0;
}
