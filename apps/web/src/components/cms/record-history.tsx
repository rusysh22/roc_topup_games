import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { FIELDS, type FieldKey } from "@/i18n/fields";
import { formatDateTimeWib } from "@/lib/format";

import { CodeLabel } from "./code-label";

const ENTITY_PREFIX: Record<string, string> = {
  Category: "category",
  Game: "game",
  SkuGroup: "skuGroup",
  Sku: "sku",
  AccountSchema: "accountSchema",
  Banner: "banner",
  PromoCode: "promoCode",
  FlashSale: "flashSale",
  Announcement: "announcement",
  CmsPage: "cmsPage",
  Faq: "faq",
  SearchAlias: "searchAlias",
  PaymentMethod: "paymentMethod",
  Supplier: "supplier",
  SkuSupplier: "skuSupplier",
  Order: "order",
  RefundRequest: "refund",
  ManualTask: "manualTask",
  User: "customer",
  WalletAdjustRequest: "walletAdjust",
  ResellerApplication: "resellerApp",
  Setting: "setting",
  NotificationTemplate: "notificationTemplate",
  Review: "review",
  BlacklistEntry: "blacklist",
  ReconciliationRun: "reconciliation",
};

const IGNORED = new Set(["id", "createdAt", "updatedAt", "inactiveReason"]);

/** Nama kolom → label fields.ts (nameId/nameEn → `game.name`). Tak dikenal → dilewati. */
function changedLabels(entity: string, before: unknown, after: unknown, locale: Locale): string[] {
  if (typeof before !== "object" || before === null || typeof after !== "object" || after === null)
    return [];
  const b = before as Record<string, unknown>;
  const a = after as Record<string, unknown>;
  const prefix = ENTITY_PREFIX[entity];
  const labels = new Set<string>();
  for (const key of Object.keys(a)) {
    if (IGNORED.has(key) || JSON.stringify(a[key]) === JSON.stringify(b[key])) continue;
    // Kunci persis dulu (game.categoryId), lalu bentuk bilingual (nameId → game.name).
    const base = key.replace(/(Id|En)$/, "");
    const candidates = [
      `${prefix}.${key}`,
      `${prefix}.${base}`,
      `${prefix}.${key.replace(/Key$/, "")}`,
    ];
    if (key === "prices") candidates.push("sku.pricePublic");
    if (key === "suppliers") candidates.push("sku.costPrice");
    const hit = candidates.find((c) => c in FIELDS) as FieldKey | undefined;
    if (hit) labels.add(FIELDS[hit].label[contentLocale(locale)]);
  }
  return [...labels];
}

type HistoryRow = {
  id: string;
  entity: string;
  action: string;
  actorName: string;
  createdAt: Date;
  before: unknown;
  after: unknown;
};

/** Chatter FormPage — 09 §2.2: riwayat perubahan otomatis dari audit log (append-only). */
export function RecordHistory({ locale, rows }: { locale: Locale; rows: readonly HistoryRow[] }) {
  const t = createTranslator(locale);
  return (
    <>
      <h2 className="t-h3">{t("cms.form.history")}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-[13px] text-fog">{t("cms.form.historyEmpty")}</p>
      ) : (
        <ol className="mt-3 flex flex-col">
          {rows.map((row) => {
            const labels =
              row.action === "update"
                ? changedLabels(row.entity, row.before, row.after, locale)
                : [];
            return (
              <li
                key={row.id}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-l border-steel py-2 pl-4"
              >
                <CodeLabel domain="auditAction" code={row.action} locale={locale} />
                <span className="text-[13px]">
                  {t("cms.form.historyBy", { name: row.actorName || "—" })}
                </span>
                <time dateTime={row.createdAt.toISOString()} className="text-[12px] text-fog">
                  {formatDateTimeWib(row.createdAt)}
                </time>
                {labels.length > 0 ? (
                  <span className="w-full text-[12px] text-fog">
                    {t("cms.form.historyChanged", { fields: labels.join(", ") })}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
