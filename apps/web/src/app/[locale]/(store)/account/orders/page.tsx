import { ReceiptText } from "lucide-react";
import { notFound } from "next/navigation";

import { Panel, SectionHeader } from "@/components/account/parts";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { requireUser } from "@/server/user-session";

/**
 * Riwayat pesanan — ACC-03. Order engine belum ada (Batch 05) → status kosong yang jujur.
 * Komponen daftar (`OrdersList`, bentuk data DemoOrder) dipakai lagi saat order nyata ada.
 */
export default async function AccountOrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  await requireUser(locale, `/${locale}/account/orders`);

  return (
    <div>
      <SectionHeader as="h1" title={t("account.orders.title")} />
      <Panel>
        <EmptyState
          icon={ReceiptText}
          title={t("accountLive.ordersEmptyTitle")}
          description={t("accountLive.ordersEmptyMessage")}
          action={
            <ButtonLink href={localePath(locale)} variant="secondary" size="sm">
              {t("accountLive.browseGames")}
            </ButtonLink>
          }
        />
      </Panel>
    </div>
  );
}
