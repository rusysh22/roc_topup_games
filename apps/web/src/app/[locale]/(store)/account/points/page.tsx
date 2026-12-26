import { AlertTriangle, Coins } from "lucide-react";
import { notFound } from "next/navigation";

import { Panel, SectionHeader } from "@/components/account/parts";
import { MetaRow } from "@/components/ui/meta";
import { EmptyState } from "@/components/ui/empty-state";
import { RollingNumber } from "@/components/ui/rolling-number";
import { Tag } from "@/components/ui/tag";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeShortWib, formatDateWib, formatInteger, formatMoney } from "@/lib/format";
import { getAvailablePoints, listPointEntries } from "@/server/points/ledger";
import { getStoreSettings } from "@/server/settings";
import { requireUser } from "@/server/user-session";

function findNextExpiry(
  entries: ReadonlyArray<{ type: string; expiresAt: Date | null }>,
): Date | undefined {
  const now = new Date();
  const soonDeadline = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  return entries
    .filter(
      (e) => e.type === "EARN" && e.expiresAt && e.expiresAt > now && e.expiresAt <= soonDeadline,
    )
    .map((e) => e.expiresAt!)
    .sort((a, b) => a.getTime() - b.getTime())[0];
}

export default async function AccountPointsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const { user } = await requireUser(locale, `/${locale}/account/points`);

  const [points, entries, settings] = await Promise.all([
    getAvailablePoints(user.id),
    listPointEntries(user.id, 50),
    getStoreSettings(),
  ]);

  const nextExpiry = findNextExpiry(entries);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader as="h1" title={t("account.points.title")} />
      <Panel labelledBy="pts-current">
        <h2 id="pts-current" className="text-[13px] leading-5 text-fog">
          {t("account.points.current")}
        </h2>
        <div data-testid="points-balance-value">
          <RollingNumber
            value={points}
            locale={locale}
            format="integer"
            className="t-display mt-1 text-gold"
          />
        </div>
        <p className="mt-1 text-[13px] leading-5 text-fog">
          {t("accountLive.points.valueHint", {
            value: formatMoney(BigInt(settings.pointsValueIdr), locale),
            maxPct: Math.round(settings.pointsRedeemMaxBp / 100),
          })}
        </p>

        {nextExpiry ? (
          <div className="mt-4 flex items-center gap-2.5 border border-peach/40 bg-peach-tint px-3.5 py-2.5 text-[13px]">
            <AlertTriangle size={16} className="shrink-0 text-peach" aria-hidden="true" />
            <span>
              {t("accountLive.points.expiringSoon", {
                date: formatDateWib(nextExpiry, locale),
              })}
            </span>
          </div>
        ) : null}
      </Panel>

      <Panel labelledBy="pts-history">
        <SectionHeader id="pts-history" title={t("account.points.historyTitle")} />
        {entries.length === 0 ? (
          <EmptyState
            icon={Coins}
            title={t("accountLive.points.emptyTitle")}
            description={t("accountLive.points.emptyMessage")}
          />
        ) : (
          <ul className="divide-y divide-steel border-t border-steel">
            {entries.map((e) => {
              const credit = e.points > 0;
              return (
                <li
                  key={e.id}
                  data-testid="point-entry-row"
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-[14px]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Tag tone={e.type === "EARN" ? "volt" : "fog"}>
                        {t(`accountLive.points.types.${e.type}`)}
                      </Tag>
                      <span className="font-medium">{e.note || e.refId}</span>
                    </div>
                    <MetaRow gap="sm" className="mt-0.5 text-[12px] text-fog">
                      <span>{formatDateTimeShortWib(e.createdAt, locale)}</span>
                      {e.expiresAt ? (
                        <span className="text-orange">
                          {t("accountLive.points.expiresAt", {
                            date: formatDateWib(e.expiresAt, locale),
                          })}
                        </span>
                      ) : null}
                    </MetaRow>
                  </div>
                  <p
                    className={cx(
                      "num font-semibold whitespace-nowrap",
                      credit ? "text-gold" : "text-peach",
                    )}
                  >
                    {credit ? "+" : "-"}
                    {formatInteger(Math.abs(e.points), locale)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
