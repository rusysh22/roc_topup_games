import { notFound } from "next/navigation";

import { BalancePanel, type SerializedPayMethod } from "@/components/account/balance-panel";
import { isLocale } from "@/i18n/config";
import { db } from "@/server/db";
import { getStoreSettings } from "@/server/settings";
import { requireUser } from "@/server/user-session";
import { getWalletBalance, listWalletEntries } from "@/server/wallet/ledger";
import { listUserTopups } from "@/server/wallet/topup";

export default async function AccountBalancePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { user } = await requireUser(locale, `/${locale}/account/balance`);

  const [balance, entries, pendingTopups, settings, methodRows] = await Promise.all([
    getWalletBalance(user.id),
    listWalletEntries(user.id, { take: 200 }),
    listUserTopups(user.id, 5),
    getStoreSettings(),
    db.paymentMethod.findMany({
      where: { active: true, group: { not: "BALANCE" } },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    }),
  ]);

  const methods: SerializedPayMethod[] = methodRows.map((m) => ({
    code: m.code,
    group: m.group,
    name: { id: m.nameId, en: m.nameEn || m.nameId },
    feeFlat: m.feeFlat.toString(),
    feeBp: m.feeBp,
    feePaidBy: m.feePaidBy,
    minAmount: m.minAmount.toString(),
    maxAmount: m.maxAmount.toString(),
  }));

  return (
    <BalancePanel
      locale={locale}
      balance={balance.toString()}
      initialFilter={(await searchParams).type === "TOPUP" ? "TOPUP" : "ALL"}
      emailVerified={user.emailVerified}
      topupMin={settings.walletTopupMin.toString()}
      topupMax={settings.walletTopupMax.toString()}
      sandboxAllowed={process.env.NODE_ENV !== "production"}
      methods={methods}
      entries={entries.map((e) => ({
        id: e.id,
        type: e.type,
        amount: e.amount.toString(),
        balanceAfter: e.balanceAfter.toString(),
        refType: e.refType,
        refId: e.refId,
        note: e.note,
        createdAt: e.createdAt.toISOString(),
      }))}
      pendingTopups={pendingTopups
        .filter((p) => p.status === "PENDING")
        .map((p) => ({
          id: p.id,
          invoice: p.invoice,
          total: p.total.toString(),
          methodCode: p.methodCode,
          gateway: p.gateway,
          qrString: p.qrString,
          vaNumber: p.vaNumber,
          payCode: p.payCode,
          expiresAt: p.expiresAt.toISOString(),
        }))}
    />
  );
}
