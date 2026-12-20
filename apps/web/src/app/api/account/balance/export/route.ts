import { NextResponse, type NextRequest } from "next/server";

import type { WalletEntryType } from "@/generated/prisma/enums";
import { toCsv } from "@/lib/cms-url";
import { formatDateTimeWib } from "@/lib/format";
import { db } from "@/server/db";
import { currentSession } from "@/server/user-session";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set<WalletEntryType>(["TOPUP", "PURCHASE", "REFUND", "ADJUST"]);

export async function GET(req: NextRequest) {
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ status: "UNAUTHORIZED" }, { status: 401 });
  }

  const rawType = req.nextUrl.searchParams.get("type")?.toUpperCase() ?? "";
  const typeFilter = ALLOWED_TYPES.has(rawType as WalletEntryType)
    ? (rawType as WalletEntryType)
    : undefined;

  const entries = await db.walletEntry.findMany({
    where: { userId: session.user.id, ...(typeFilter ? { type: typeFilter } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 5000,
  });

  const csv = toCsv(
    ["Waktu (WIB)", "Tipe", "Nominal (IDR)", "Saldo Sesudah (IDR)", "Referensi", "Catatan"],
    entries.map((e) => [
      formatDateTimeWib(e.createdAt),
      e.type,
      e.amount.toString(),
      e.balanceAfter.toString(),
      `${e.refType}:${e.refId}`,
      e.note,
    ]),
  );

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="wallet-ledger.csv"',
      "cache-control": "no-store",
    },
  });
}
