import { notFound } from "next/navigation";

import { Panel, SectionHeader } from "@/components/account/parts";
import { DEMO_POINTS_EXPIRING, currentPoints, pointHistory } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeShortWib, formatDateWib, formatInteger } from "@/lib/format";

/** Poin — ACC-06: saldo poin + mutasi perolehan/penukaran/kedaluwarsa. */
export default async function AccountPointsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader as="h1" title={t("account.points.title")} />

      <Panel labelledBy="pts-current">
        <h2 id="pts-current" className="text-[13px] leading-5 text-fog">
          {t("account.points.current")}
        </h2>
        <p className="t-display mt-1">{formatInteger(currentPoints(), locale)}</p>
        <p className="text-[13px] leading-5 text-peach">
          {t("account.overview.pointsExpiring", {
            points: formatInteger(DEMO_POINTS_EXPIRING.points, locale),
            date: formatDateWib(DEMO_POINTS_EXPIRING.date, locale),
          })}
        </p>
        <p className="mt-2 text-[13px] leading-5 text-fog">{t("account.points.note")}</p>
      </Panel>

      <Panel labelledBy="pts-history">
        <SectionHeader id="pts-history" title={t("account.points.historyTitle")} />
        <ul className="border-t border-steel">
          {pointHistory().map((row) => (
            <li key={row.id} className="flex items-center gap-4 border-b border-steel py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{t(`account.points.type.${row.type}`)}</p>
                <p className="flex flex-wrap gap-x-3 text-[13px] leading-5 text-fog">
                  <span className="font-mono text-[12px]">{row.reference}</span>
                  <span>{formatDateTimeShortWib(row.createdAt, locale)}</span>
                </p>
              </div>
              <p
                className={cx(
                  "t-h3 num shrink-0",
                  row.type === "earn"
                    ? "text-volt"
                    : row.type === "expire"
                      ? "text-peach"
                      : "text-bone",
                )}
              >
                {row.points > 0 ? "+" : "−"}
                {formatInteger(Math.abs(row.points), locale)}
              </p>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
