import { CodeLabel } from "@/components/cms/code-label";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";
import type { ListParams } from "@/lib/cms-url";
import { formatDateTimeWib, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import type { Actor } from "@/server/audit";
import { listCmsOrders } from "@/server/cms/orders";
import { db } from "@/server/db";
import { can } from "@/server/policy";

import { bulkRetryOrdersAction } from "./actions";

const BASE = "/cms/orders";

export async function OrdersListView({
  locale,
  actor,
  lp,
  needsActionOnly,
}: {
  locale: Locale;
  actor: Actor;
  lp: ListParams;
  needsActionOnly: boolean;
}) {
  const t = createTranslator(locale);
  const [result, games, methods] = await Promise.all([
    listCmsOrders(actor, lp, { needsActionOnly }),
    db.game.findMany({ select: { id: true, nameId: true }, orderBy: { nameId: "asc" } }),
    db.paymentMethod.findMany({
      select: { code: true, nameId: true },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    }),
  ]);

  const basePath = localePath(locale, needsActionOnly ? `${BASE}/action` : BASE);
  const exportHref = `/api/cms/export/orders?locale=${locale}${needsActionOnly ? "&needsAction=1" : ""}`;

  return (
    <ListPage
      locale={locale}
      title={t(needsActionOnly ? "cms.items.ordersAction" : "cms.items.ordersAll")}
      intro={t(needsActionOnly ? "cms.intro.ordersAction" : "cms.intro.ordersAll")}
      basePath={basePath}
      params={lp}
      result={result}
      exportHref={exportHref}
      bulkActions={
        can(actor.role, "orders.retry")
          ? [
              {
                id: "retry",
                label: t("cms.order.actions.bulkRetry"),
                action: bulkRetryOrdersAction,
              },
            ]
          : undefined
      }
      rowKey={(r) => r.id}
      rowLabel={(r) => r.invoice}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        ...(needsActionOnly
          ? []
          : [
              {
                key: "status",
                field: "order.status" as const,
                options: codeOptions("orderStatus", locale),
              },
            ]),
        {
          key: "method",
          field: "order.method" as const,
          options: methods.map((m) => ({ value: m.code, label: m.nameId })),
        },
        {
          key: "game",
          field: "order.product" as const,
          options: games.map((g) => ({ value: g.id, label: g.nameId })),
        },
      ]}
      groupBy={[
        {
          key: "status",
          field: "order.status",
          get: (r) => ({
            key: r.status,
            label: <CodeLabel domain="orderStatus" code={r.status} locale={locale} />,
          }),
        },
        {
          key: "method",
          field: "order.method",
          get: (r) => ({
            key: r.payments[0]?.methodCode ?? "-",
            label: r.payments[0]?.method.nameId ?? r.payments[0]?.methodCode ?? "-",
          }),
        },
      ]}
      columns={[
        {
          field: "order.invoice",
          cell: (r) => <span className="font-mono text-[13px]">{r.invoice}</span>,
        },
        {
          field: "order.createdAt",
          cell: (r) => <span className="text-fog">{formatDateTimeWib(r.createdAt)}</span>,
        },
        {
          field: "order.product",
          cell: (r) => {
            const line = r.lines[0];
            return line ? `${line.gameNameId} · ${line.skuNameId}` : "–";
          },
        },
        {
          field: "order.phone",
          cell: (r) => <span className="font-mono text-[13px] text-fog">{r.phone}</span>,
        },
        {
          field: "order.method",
          cell: (r) => r.payments[0]?.method.nameId ?? r.payments[0]?.methodCode ?? "–",
        },
        {
          field: "order.status",
          cell: (r) => <CodeLabel domain="orderStatus" code={r.status} locale={locale} />,
        },
        {
          field: "order.total",
          align: "right",
          cell: (r) => <span className="num">{formatMoney(r.total, locale)}</span>,
          aggregate: (rows) =>
            formatMoney(
              rows.reduce((sum, r) => sum + r.total, 0n),
              locale,
            ),
        },
      ]}
    />
  );
}
