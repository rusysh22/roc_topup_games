"use client";

import { ReceiptText } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedTabs, type TabItem } from "@/components/ui/segmented-tabs";
import { DEMO_ORDERS, type OrderStatus } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

import { OrderRow } from "./parts";

type Filter = "all" | OrderStatus;
const STATUSES: readonly OrderStatus[] = ["success", "processing", "pending", "failed"];

/** ACC-03 — riwayat pesanan dengan filter status (segmented persegi, bukan pill). */
export function OrdersList({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const [filter, setFilter] = useState<Filter>("all");
  const items: TabItem<Filter>[] = [
    { value: "all", label: t("account.orders.all") },
    ...STATUSES.map((s) => ({ value: s, label: t(`account.orders.filterLabel.${s}`) })),
  ];
  const orders = filter === "all" ? DEMO_ORDERS : DEMO_ORDERS.filter((o) => o.status === filter);

  return (
    <div>
      <SegmentedTabs
        items={items}
        value={filter}
        onValueChange={setFilter}
        label={t("account.orders.filter")}
        idBase="orders"
      />
      <div
        id="orders-panel"
        role="tabpanel"
        aria-labelledby={`orders-tab-${filter}`}
        className="mt-4"
      >
        <p className="mb-2 text-[13px] leading-5 text-fog">
          {t("account.orders.count", { count: orders.length })}
        </p>
        {orders.length > 0 ? (
          <ul className="border-t border-steel">
            {orders.map((order) => (
              <OrderRow key={order.invoice} order={order} locale={locale} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={ReceiptText}
            title={t("account.orders.emptyTitle")}
            description={t("account.orders.emptyMessage")}
          />
        )}
      </div>
    </div>
  );
}
