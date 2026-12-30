"use client";

import { ArrowDownLeft, ArrowUpRight, Download, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { RollingNumber } from "@/components/ui/rolling-number";
import { Tag } from "@/components/ui/tag";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { createTranslator, type Locale } from "@/i18n";
import { quoteMethod, type PayMethod } from "@/lib/checkout/totals";
import { cx } from "@/lib/cx";
import { formatDateTimeShortWib, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";

import { Panel, SectionHeader } from "./parts";
import { contentLocale } from "@/i18n/config";

export type SerializedPayMethod = {
  code: string;
  group: PayMethod["group"];
  name: { id: string; en: string };
  feeFlat: string;
  feeBp: number;
  feePaidBy: PayMethod["feePaidBy"];
  minAmount: string;
  maxAmount: string;
};

export type WalletEntryItem = {
  id: string;
  type: "TOPUP" | "PURCHASE" | "REFUND" | "ADJUST";
  amount: string;
  balanceAfter: string;
  refType: string;
  refId: string;
  note: string;
  createdAt: string;
};

export type PendingTopupItem = {
  id: string;
  invoice: string;
  total: string;
  methodCode: string;
  gateway: string;
  qrString: string;
  vaNumber: string;
  payCode: string;
  expiresAt: string;
};

const QUICK_AMOUNTS = [20_000n, 50_000n, 100_000n, 250_000n];
const FILTERS = ["ALL", "TOPUP", "PURCHASE", "REFUND", "ADJUST"] as const;

export function BalancePanel({
  locale,
  balance,
  initialFilter,
  emailVerified,
  topupMin,
  topupMax,
  sandboxAllowed,
  methods,
  entries,
  pendingTopups,
}: {
  locale: Locale;
  balance: string;
  /** Saringan awal riwayat (dari kotak "Total isi saldo"). */
  initialFilter: (typeof FILTERS)[number];
  emailVerified: boolean;
  topupMin: string;
  topupMax: string;
  sandboxAllowed: boolean;
  methods: SerializedPayMethod[];
  entries: WalletEntryItem[];
  pendingTopups: PendingTopupItem[];
}) {
  const t = createTranslator(locale);
  const router = useRouter();
  const toast = useToast();

  const [amountInput, setAmountInput] = useState(() => groupThousands("50000", locale));
  const [methodCode, setMethodCode] = useState(methods[0]?.code ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [activeTopup, setActiveTopup] = useState<PendingTopupItem | null>(pendingTopups[0] ?? null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>(initialFilter);

  const parsedMethods = useMemo<PayMethod[]>(
    () =>
      methods.map((m) => ({
        ...m,
        feeFlat: BigInt(m.feeFlat),
        minAmount: BigInt(m.minAmount),
        maxAmount: BigInt(m.maxAmount),
      })),
    [methods],
  );

  const selectedMethod = parsedMethods.find((m) => m.code === methodCode) ?? null;
  const amountBig = useMemo(() => {
    const clean = amountInput.replace(/[^\d]/g, "");
    return clean ? BigInt(clean) : 0n;
  }, [amountInput]);
  const quote = useMemo(
    () => (selectedMethod && amountBig > 0n ? quoteMethod(selectedMethod, amountBig) : null),
    [selectedMethod, amountBig],
  );

  const visibleEntries = useMemo(
    () => (filter === "ALL" ? entries : entries.filter((e) => e.type === filter)),
    [entries, filter],
  );

  async function onCreateTopup(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!emailVerified || !methodCode || amountBig <= 0n) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/account/balance/topup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ methodCode, amount: amountBig.toString() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFormError(
          data?.status === "AMOUNT_OUT_OF_RANGE"
            ? t("accountLive.balance.rangeError", {
                min: formatMoney(BigInt(topupMin), locale),
                max: formatMoney(BigInt(topupMax), locale),
              })
            : t("accountLive.errors.generic"),
        );
        return;
      }
      setActiveTopup({
        id: data.id,
        invoice: data.invoice,
        total: data.total,
        methodCode,
        gateway: data.gateway,
        qrString: data.qrString ?? "",
        vaNumber: data.vaNumber ?? "",
        payCode: data.payCode ?? "",
        expiresAt: data.expiresAt,
      });
      toast({ tone: "success", title: t("accountLive.balance.topupCreated") });
      router.refresh();
    } catch {
      setFormError(t("accountLive.errors.generic"));
    } finally {
      setSubmitting(false);
    }
  }

  async function onSimulateTopup() {
    if (!activeTopup) return;
    setSimulating(true);
    try {
      const res = await fetch("/api/account/balance/topup/simulate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "TOPUP", id: activeTopup.id, outcome: "PAID" }),
      });
      if (!res.ok) {
        toast({ tone: "error", title: t("accountLive.errors.generic") });
        return;
      }
      setActiveTopup(null);
      toast({ tone: "success", title: t("accountLive.balance.topupPaid") });
      router.refresh();
    } catch {
      toast({ tone: "error", title: t("accountLive.errors.generic") });
    } finally {
      setSimulating(false);
    }
  }

  const exportUrl =
    filter === "ALL"
      ? "/api/account/balance/export"
      : `/api/account/balance/export?type=${encodeURIComponent(filter)}`;

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader as="h1" title={t("account.balance.title")} />

      <Panel labelledBy="bal-current">
        <h2 id="bal-current" className="text-[13px] leading-5 text-fog">
          {t("account.balance.current")}
        </h2>
        <div data-testid="wallet-balance-value">
          <RollingNumber
            value={BigInt(balance)}
            locale={locale}
            format="money"
            className="t-display mt-1 text-volt"
          />
        </div>
        <p className="mt-1 text-[13px] leading-5 text-fog">{t("account.balance.note")}</p>
      </Panel>

      <Panel labelledBy="bal-topup">
        <SectionHeader id="bal-topup" title={t("accountLive.balance.topupTitle")} />
        {!emailVerified ? (
          <div className="border border-steel bg-graphite p-4 text-[14px]">
            <p className="text-fog">{t("accountLive.balance.verifyEmail")}</p>
            <Link
              href={localePath(locale, "/account/settings")}
              className={cx(buttonClasses({ variant: "secondary", size: "sm" }), "mt-3")}
            >
              {t("account.menu.settings")}
            </Link>
          </div>
        ) : (
          <form onSubmit={onCreateTopup} className="space-y-4">
            {/* 4 kolom sejajar; HP sempit 2×2 — tombol tidak pernah terpotong/menumpuk (R12). */}
            <div className="grid grid-cols-4 gap-2 max-[480px]:grid-cols-2">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt.toString()}
                  type="button"
                  onClick={() => setAmountInput(groupThousands(amt.toString(), locale))}
                  className={cx(
                    "num border px-2 py-2 text-center text-[13px] font-medium whitespace-nowrap transition-colors",
                    amountBig === amt
                      ? "border-volt bg-volt-tint text-volt"
                      : "border-steel text-fog hover:border-bone hover:text-bone",
                  )}
                >
                  {formatMoney(amt, locale)}
                </button>
              ))}
            </div>

            <div className="grid gap-4 min-[721px]:grid-cols-2">
              <TextField
                label={t("accountLive.balance.amountLabel")}
                value={amountInput}
                inputMode="numeric"
                autoComplete="off"
                className="text-right tabular-nums"
                onChange={(e) => setAmountInput(groupThousands(e.target.value, locale))}
                hint={t("accountLive.balance.rangeHint", {
                  min: formatMoney(BigInt(topupMin), locale),
                  max: formatMoney(BigInt(topupMax), locale),
                })}
              />

              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-fog">
                  {t("accountLive.balance.methodLabel")}
                </span>
                <select
                  value={methodCode}
                  onChange={(e) => setMethodCode(e.target.value)}
                  className="h-11 w-full border border-steel bg-graphite px-3 text-[14px] text-bone outline-none focus:border-bone"
                >
                  {methods.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.name[contentLocale(locale)]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {quote && !quote.blocked ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-steel bg-graphite px-3.5 py-2.5 text-[13px]">
                <span className="text-fog">
                  {t("checkout.summary.fee")}: {formatMoney(quote.fee, locale)}
                </span>
                <span className="num font-semibold text-bone">
                  {t("checkout.summary.total")}: {formatMoney(quote.total, locale)}
                </span>
              </div>
            ) : null}

            {formError ? <p className="text-[13px] text-peach">{formError}</p> : null}

            <Button
              type="submit"
              data-testid="wallet-topup-submit"
              loading={submitting}
              loadingLabel={t("common.loading")}
              disabled={!methodCode || amountBig <= 0n || Boolean(quote?.blocked)}
            >
              {t("accountLive.balance.topupCta")}
            </Button>
          </form>
        )}

        {activeTopup ? (
          <div
            data-testid="wallet-active-topup"
            className="mt-5 border border-volt/50 bg-graphite p-4 text-[14px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono font-medium">{activeTopup.invoice}</span>
              <span className="num font-semibold text-volt">
                {formatMoney(BigInt(activeTopup.total), locale)}
              </span>
            </div>
            {activeTopup.vaNumber ? (
              <p className="mt-2 font-mono text-[13px] text-fog">VA: {activeTopup.vaNumber}</p>
            ) : activeTopup.payCode ? (
              <p className="mt-2 font-mono text-[13px] text-fog">Kode: {activeTopup.payCode}</p>
            ) : null}
            {sandboxAllowed && activeTopup.gateway === "SANDBOX_FAKE" ? (
              <div className="mt-3">
                <Button
                  type="button"
                  size="sm"
                  data-testid="simulate-topup-pay"
                  loading={simulating}
                  loadingLabel={t("common.loading")}
                  onClick={onSimulateTopup}
                >
                  {t("accountLive.balance.simulatePay")}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </Panel>

      <Panel labelledBy="bal-history">
        <div
          id="wallet-history"
          className="mb-3 scroll-mt-28 flex flex-wrap items-center justify-between gap-3"
        >
          <h2 id="bal-history" className="t-h2">
            {t("account.balance.historyTitle")}
          </h2>
          {entries.length > 0 ? (
            <a
              href={exportUrl}
              data-testid="wallet-export-csv"
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              <Download size={14} aria-hidden="true" />
              <span>{t("accountLive.balance.exportCsv")}</span>
            </a>
          ) : null}
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={cx(
                "border px-3 py-1 text-[12px] font-medium transition-colors",
                filter === f
                  ? "border-volt bg-volt-tint text-volt"
                  : "border-steel text-fog hover:border-bone hover:text-bone",
              )}
            >
              {t(`accountLive.balance.filters.${f}`)}
            </button>
          ))}
        </div>

        {visibleEntries.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title={t("accountLive.balance.emptyTitle")}
            description={t("accountLive.balance.emptyMessage")}
          />
        ) : (
          <ul className="divide-y divide-steel border-t border-steel">
            {visibleEntries.map((entry) => {
              const amt = BigInt(entry.amount);
              const credit = amt > 0n;
              return (
                <li
                  key={entry.id}
                  data-testid="wallet-entry-row"
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-[14px]"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={cx(
                        "mt-0.5 grid size-8 shrink-0 place-items-center bg-graphite",
                        credit ? "text-volt" : "text-peach",
                      )}
                    >
                      {credit ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Tag tone={credit ? "volt" : "fog"}>
                          {t(`accountLive.balance.filters.${entry.type}`)}
                        </Tag>
                        <span className="truncate font-medium">{entry.note || entry.refId}</span>
                      </div>
                      <p className="mt-0.5 text-[12px] text-fog">
                        {formatDateTimeShortWib(new Date(entry.createdAt), locale)} ·{" "}
                        {t("accountLive.balance.after", {
                          amount: formatMoney(BigInt(entry.balanceAfter), locale),
                        })}
                      </p>
                    </div>
                  </div>
                  <p
                    className={cx(
                      "num font-semibold whitespace-nowrap",
                      credit ? "text-volt" : "text-peach",
                    )}
                  >
                    {credit ? "+" : "-"}
                    {formatMoney(credit ? amt : -amt, locale)}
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

/** "50000" → "50.000" (id/ko) atau "50,000" (en) saat mengetik. */
function groupThousands(raw: string, locale: string): string {
  const sep = locale === "en" ? "," : ".";
  return raw
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}
