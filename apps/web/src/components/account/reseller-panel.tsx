"use client";

import { BadgeCheck, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { Button, buttonClasses } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { useToast } from "@/components/ui/toast";
import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";
import { formatDateTimeShortWib, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import type { Tier } from "@/server/catalog/pricing";

import type { SerializedPayMethod } from "./balance-panel";
import { Panel, SectionHeader } from "./parts";
import { contentLocale } from "@/i18n/config";

const PROGRESS_SCALE: Record<Tier, string> = {
  PUBLIC: "scale-x-0",
  MEMBER: "scale-x-25",
  SILVER: "scale-x-50",
  GOLD: "scale-x-75",
  PRO: "scale-x-100",
};

export type ResellerAppView = {
  id: string;
  mode: "FEE" | "MANUAL";
  feeAmount: string;
  status: "PENDING" | "AWAITING_PAYMENT" | "APPROVED" | "REJECTED";
  invoice: string | null;
  gateway: string | null;
  qrString: string;
  vaNumber: string;
  payCode: string;
  note: string;
  reviewNote: string;
  createdAt: string;
};

export function ResellerPanel({
  locale,
  tier,
  emailVerified,
  mode,
  activationFee,
  balance,
  sandboxAllowed,
  methods,
  latestApp,
  apiPanel,
}: {
  locale: Locale;
  tier: Tier;
  emailVerified: boolean;
  mode: "FEE" | "MANUAL";
  activationFee: string;
  balance: string;
  sandboxAllowed: boolean;
  methods: SerializedPayMethod[];
  latestApp: ResellerAppView | null;
  /** Panel API reseller (hanya tier Reseller). */
  apiPanel?: ReactNode;
}) {
  const t = createTranslator(locale);
  const router = useRouter();
  const toast = useToast();

  const [payMethod, setPayMethod] = useState("BALANCE");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const feeBig = BigInt(activationFee);
  const balBig = BigInt(balance);
  const progressScale = PROGRESS_SCALE[tier];
  const isWaiting =
    latestApp && (latestApp.status === "PENDING" || latestApp.status === "AWAITING_PAYMENT");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/account/reseller", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          methodCode: mode === "FEE" ? payMethod : undefined,
          note: note.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          data?.status === "INSUFFICIENT_BALANCE"
            ? t("checkout.confirm.insufficientBalance")
            : t("accountLive.errors.generic"),
        );
        return;
      }
      toast({
        tone: "success",
        title: data?.upgraded
          ? t("accountLive.reseller.upgraded")
          : t("accountLive.reseller.submitted"),
      });
      router.refresh();
    } catch {
      setError(t("accountLive.errors.generic"));
    } finally {
      setSubmitting(false);
    }
  }

  async function onSimulatePay() {
    if (!latestApp) return;
    setSimulating(true);
    try {
      const res = await fetch("/api/account/balance/topup/simulate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "RESELLER", id: latestApp.id, outcome: "PAID" }),
      });
      if (!res.ok) {
        toast({ tone: "error", title: t("accountLive.errors.generic") });
        return;
      }
      toast({ tone: "success", title: t("accountLive.reseller.upgraded") });
      router.refresh();
    } catch {
      toast({ tone: "error", title: t("accountLive.errors.generic") });
    } finally {
      setSimulating(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader as="h1" title={t("accountLive.reseller.title")} />

      <Panel labelledBy="rsl-tier">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="rsl-tier" className="text-[13px] leading-5 text-fog">
              {t("account.tier.label")}
            </h2>
            <p data-testid="reseller-current-tier" className="t-h1 mt-1 text-volt">
              {t(`account.tier.${tier}`)}
            </p>
          </div>
          <Tag tone={tier === "PRO" ? "volt" : "fog"}>
            <ShieldCheck size={14} aria-hidden="true" />
            <span>{t(`account.tier.${tier}`)}</span>
          </Tag>
        </div>

        {/* A2: bilah progres tier bergaris persegi dengan scaleX 600ms */}
        <div className="mt-5">
          <div className="h-2 w-full overflow-hidden bg-graphite">
            <div
              className={cx(
                "h-full w-full origin-left bg-volt transition-transform duration-[600ms] ease-[var(--ease-snap)]",
                progressScale,
              )}
            />
          </div>
          <div className="mt-2 flex justify-between text-[12px] text-fog">
            <span>{t("account.tier.PUBLIC")}</span>
            <span>{t("account.tier.MEMBER")}</span>
            <span>{t("account.tier.SILVER")}</span>
            <span>{t("account.tier.GOLD")}</span>
            <span className="text-volt">{t("account.tier.PRO")}</span>
          </div>
        </div>
        <p className="mt-4 text-[14px] text-fog">{t("accountLive.reseller.benefit")}</p>
      </Panel>

      <Panel labelledBy="rsl-action">
        <SectionHeader id="rsl-action" title={t("accountLive.reseller.upgradeTitle")} />

        {tier === "PRO" ? (
          <div className="flex items-start gap-3 border border-volt/40 bg-volt-tint p-4 text-[14px]">
            <BadgeCheck size={18} className="mt-0.5 shrink-0 text-volt" aria-hidden="true" />
            <div>
              <p className="font-semibold text-volt">{t("accountLive.reseller.activeTitle")}</p>
              <p className="mt-1 text-fog">{t("accountLive.reseller.activeMessage")}</p>
            </div>
          </div>
        ) : !emailVerified ? (
          <div className="border border-steel bg-graphite p-4 text-[14px]">
            <p className="text-fog">{t("accountLive.reseller.verifyEmail")}</p>
            <Link
              href={localePath(locale, "/account/settings")}
              className={cx(buttonClasses({ variant: "secondary", size: "sm" }), "mt-3")}
            >
              {t("account.menu.settings")}
            </Link>
          </div>
        ) : isWaiting && latestApp ? (
          <div
            data-testid="reseller-pending-box"
            className="border border-steel bg-graphite p-4 text-[14px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Tag tone="fog">{t(`accountLive.reseller.status.${latestApp.status}`)}</Tag>
              <span className="text-[12px] text-fog">
                {formatDateTimeShortWib(new Date(latestApp.createdAt), locale)}
              </span>
            </div>
            {latestApp.status === "AWAITING_PAYMENT" && latestApp.invoice ? (
              <div className="mt-3 space-y-1.5">
                <p className="font-mono text-[13px]">{latestApp.invoice}</p>
                <p className="num font-semibold text-volt">
                  {formatMoney(BigInt(latestApp.feeAmount), locale)}
                </p>
                {sandboxAllowed && latestApp.gateway === "SANDBOX_FAKE" ? (
                  <div className="pt-2">
                    <Button
                      type="button"
                      size="sm"
                      data-testid="simulate-reseller-pay"
                      loading={simulating}
                      loadingLabel={t("common.loading")}
                      onClick={onSimulatePay}
                    >
                      {t("accountLive.balance.simulatePay")}
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-fog">{t("accountLive.reseller.pendingManualNote")}</p>
            )}
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            {latestApp?.status === "REJECTED" && latestApp.reviewNote ? (
              <div className="border border-peach/40 bg-peach-tint p-3.5 text-[13px]">
                <p className="font-medium text-peach">{t("accountLive.reseller.rejectedTitle")}</p>
                <p className="mt-1 text-bone">{latestApp.reviewNote}</p>
              </div>
            ) : null}

            {mode === "FEE" && feeBig > 0n ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border border-steel bg-graphite px-4 py-3 text-[14px]">
                  <span className="text-fog">{t("accountLive.reseller.activationFee")}</span>
                  <span className="num font-semibold text-volt">{formatMoney(feeBig, locale)}</span>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-medium text-fog">
                    {t("accountLive.balance.methodLabel")}
                  </span>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    data-testid="reseller-method-select"
                    className="h-11 w-full border border-steel bg-graphite px-3 text-[14px] text-bone outline-none focus:border-bone"
                  >
                    <option value="BALANCE">
                      {t("account.overview.balance")} ({formatMoney(balBig, locale)})
                    </option>
                    {methods.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.name[contentLocale(locale)]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-fog">
                  {t("accountLive.reseller.noteLabel")}
                </span>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("accountLive.reseller.notePlaceholder")}
                  className="w-full border border-steel bg-graphite px-3.5 py-2.5 text-[14px] text-bone outline-none placeholder:text-fog focus:border-bone"
                />
              </label>
            )}

            {error ? <p className="text-[13px] text-peach">{error}</p> : null}

            <Button
              type="submit"
              data-testid="reseller-apply-btn"
              loading={submitting}
              loadingLabel={t("common.loading")}
            >
              {mode === "FEE" && feeBig > 0n
                ? t("accountLive.reseller.payUpgrade", {
                    amount: formatMoney(feeBig, locale),
                  })
                : t("accountLive.reseller.applyManual")}
            </Button>
          </form>
        )}
      </Panel>
      {apiPanel}
    </div>
  );
}
