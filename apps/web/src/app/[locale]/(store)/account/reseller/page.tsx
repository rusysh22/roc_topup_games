import { notFound } from "next/navigation";

import type { SerializedPayMethod } from "@/components/account/balance-panel";
import { ResellerApiPanel } from "@/components/account/reseller-api-panel";
import { ResellerPanel } from "@/components/account/reseller-panel";
import { isLocale } from "@/i18n/config";
import { RESELLER_ENABLED } from "@/lib/features";
import { siteBaseUrl } from "@/lib/seo";
import { db } from "@/server/db";
import { getStoreSettings } from "@/server/settings";
import { requireUser } from "@/server/user-session";
import { getWalletBalance } from "@/server/wallet/ledger";

export default async function AccountResellerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { user } = await requireUser(locale, `/${locale}/account/reseller`);

  const [dbUser, settings, balance, methodRows, latestApp, apiKey] = await Promise.all([
    db.user.findUnique({
      where: { id: user.id },
      select: { tier: true, emailVerified: true },
    }),
    getStoreSettings(),
    getWalletBalance(user.id),
    db.paymentMethod.findMany({
      where: { active: true, group: { not: "BALANCE" } },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    }),
    db.resellerApplication.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    }),
    db.resellerApiKey.findUnique({
      where: { userId: user.id },
      select: {
        keyPrefix: true,
        ipWhitelist: true,
        callbackUrl: true,
        lastUsedAt: true,
        createdAt: true,
      },
    }),
  ]);
  const tier = dbUser?.tier ?? user.tier;
  // Pengajuan reseller belum dibuka (D-045): halaman ini hanya untuk akun yang sudah Reseller,
  // supaya mereka tetap bisa mengurus kunci API (D-053).
  if (!RESELLER_ENABLED && tier !== "RESELLER") notFound();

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
    <ResellerPanel
      locale={locale}
      tier={tier}
      apiPanel={
        tier === "RESELLER" ? (
          <ResellerApiPanel
            locale={locale}
            baseUrl={siteBaseUrl()}
            apiKey={
              apiKey
                ? {
                    keyPrefix: apiKey.keyPrefix,
                    ipWhitelist: apiKey.ipWhitelist,
                    callbackUrl: apiKey.callbackUrl,
                    lastUsedAt: apiKey.lastUsedAt?.toISOString() ?? null,
                    createdAt: apiKey.createdAt.toISOString(),
                  }
                : null
            }
          />
        ) : null
      }
      emailVerified={dbUser?.emailVerified ?? user.emailVerified}
      mode={settings.resellerMode}
      activationFee={settings.resellerActivationFee.toString()}
      balance={balance.toString()}
      sandboxAllowed={process.env.NODE_ENV !== "production"}
      methods={methods}
      latestApp={
        latestApp
          ? {
              id: latestApp.id,
              mode: latestApp.mode === "MANUAL" ? "MANUAL" : "FEE",
              feeAmount: latestApp.feeAmount.toString(),
              status: latestApp.status,
              invoice: latestApp.invoice,
              gateway: latestApp.gateway,
              qrString: latestApp.qrString,
              vaNumber: latestApp.vaNumber,
              payCode: latestApp.payCode,
              note: latestApp.note,
              reviewNote: latestApp.reviewNote,
              createdAt: latestApp.createdAt.toISOString(),
            }
          : null
      }
    />
  );
}
