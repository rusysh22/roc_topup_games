"use client";

import { AlertTriangle, Check, RefreshCw } from "lucide-react";
import { useState, useTransition } from "react";

import type { FormState } from "@/components/cms/form-state";
import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { formatDateTimeWib } from "@/lib/format";

export type AlertRow = {
  id: string;
  type: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  message: string;
  createdAt: string;
};

export function SupplierAlertsBar({
  locale,
  alerts,
  onSync,
  onResolve,
}: {
  locale: Locale;
  alerts: AlertRow[];
  onSync: () => Promise<FormState>;
  onResolve: (alertId: string) => Promise<void>;
}) {
  const t = createTranslator(locale);
  const [syncState, setSyncState] = useState<FormState | null>(null);
  const [syncPending, startSync] = useTransition();
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [, startResolve] = useTransition();

  return (
    <section
      aria-label={t("cms.suppliers.syncNow")}
      className="space-y-3 px-6 pt-5 max-[600px]:px-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border border-steel bg-graphite px-4 py-3">
        <p className="text-[13px] text-fog">{t("cms.suppliers.syncHint")}</p>
        <Button
          size="sm"
          data-testid="cms-supplier-sync"
          loading={syncPending}
          loadingLabel={t("cms.suppliers.syncNow")}
          onClick={() =>
            startSync(async () => {
              setSyncState(await onSync());
            })
          }
        >
          <RefreshCw size={14} aria-hidden="true" />
          {t("cms.suppliers.syncNow")}
        </Button>
      </div>

      {syncState?.status === "saved" ? (
        <div
          data-testid="cms-supplier-sync-ok"
          className="border border-volt bg-carbon px-4 py-2 text-[13px] text-volt"
        >
          {t("cms.suppliers.syncDone")}
        </div>
      ) : null}

      {syncState?.status === "error" ? (
        <div
          role="alert"
          className="border border-peach bg-carbon px-4 py-2 text-[13px] text-peach"
        >
          {t("cms.suppliers.syncFailed")}
        </div>
      ) : null}

      {alerts.length > 0 ? (
        <section data-testid="cms-admin-alerts" className="border border-peach bg-carbon p-4">
          <div className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-peach">
            <AlertTriangle size={15} aria-hidden="true" />
            <span>{t("cms.suppliers.activeAlerts", { count: alerts.length })}</span>
          </div>
          <ul className="space-y-2">
            {alerts.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-start justify-between gap-3 border border-steel bg-graphite px-3 py-2 text-[13px]"
              >
                <div>
                  <div className="font-medium text-bone">
                    <span className="mr-2 font-mono text-[11px] text-peach">[{a.type}]</span>
                    {a.title}
                  </div>
                  <p className="text-[12px] text-fog">
                    {a.message} · {formatDateTimeWib(new Date(a.createdAt))}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={resolvingId === a.id}
                  onClick={() => {
                    setResolvingId(a.id);
                    startResolve(async () => {
                      await onResolve(a.id);
                      setResolvingId(null);
                    });
                  }}
                >
                  <Check size={13} aria-hidden="true" />
                  {t("cms.suppliers.resolveAlert")}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
