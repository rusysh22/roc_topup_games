import { notFound } from "next/navigation";

import { OrdersList } from "@/components/account/orders-list";
import { Panel, SectionHeader } from "@/components/account/parts";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";

/** Riwayat pesanan — ACC-03. */
export default async function AccountOrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);

  return (
    <div>
      <SectionHeader as="h1" title={t("account.orders.title")} />
      <Panel>
        <OrdersList locale={locale} />
      </Panel>
    </div>
  );
}
