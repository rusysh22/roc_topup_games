"use client";

import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button, buttonClasses } from "@/components/ui/button";
import { Countdown } from "@/components/ui/countdown";
import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import type { PublicOrderView } from "@/server/orders/queries";

export type QrMatrix = { size: number; data: number[] };

const TERMINAL = new Set(["SUCCESS", "FAILED", "REFUNDED", "EXPIRED", "CANCELLED"]);
const BRANCH_STATUSES = new Set(["ON_HOLD", "EXPIRED", "CANCELLED", "FAILED", "REFUNDED"]);

function stepIndex(status: PublicOrderView["status"]): number {
  if (status === "AWAITING_PAYMENT") return 0;
  if (status === "PAID") return 1;
  if (status === "PROCESSING" || status === "MANUAL_QUEUE") return 2;
  if (status === "SUCCESS") return 3;
  if (status === "ON_HOLD" || status === "FAILED" || status === "REFUNDED") return 1;
  return 0;
}

/**
 * Halaman pembayaran & status pesanan (02 §6.4, 08 P1–P6).
 * SSE real-time dengan fallback polling 5 detik; berhenti otomatis saat status final.
 */
export function OrderView({
  initialOrder,
  token,
  locale,
  qrMatrix,
  sandboxSimAllowed,
}: {
  initialOrder: PublicOrderView;
  token: string;
  locale: Locale;
  qrMatrix: QrMatrix | null;
  sandboxSimAllowed: boolean;
}) {
  const t = createTranslator(locale);
  const [order, setOrder] = useState<PublicOrderView>(initialOrder);
  const [copied, setCopied] = useState(false);
  const [procNoteIdx, setProcNoteIdx] = useState(0);
  const [simState, setSimState] = useState<"idle" | "sending" | "error">("idle");
  const copyTimer = useRef<number | undefined>(undefined);

  const isTerminal = TERMINAL.has(order.status);
  const isBranch = BRANCH_STATUSES.has(order.status);
  const activeStep = stepIndex(order.status);

  // PAY-05: SSE + polling 5 detik sampai status final.
  useEffect(() => {
    if (isTerminal) return;
    let active = true;
    const url = `/api/orders/${encodeURIComponent(order.invoice)}/stream?t=${encodeURIComponent(token)}`;
    let es: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      es = new EventSource(url);
      es.onmessage = (ev) => {
        if (!active) return;
        try {
          const next = JSON.parse(ev.data) as PublicOrderView;
          setOrder(next);
          if (TERMINAL.has(next.status)) es?.close();
        } catch {
          // Abaikan pesan malformed.
        }
      };
    }

    const poll = window.setInterval(async () => {
      if (!active) return;
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(order.invoice)}?t=${encodeURIComponent(token)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const next = (await res.json()) as PublicOrderView;
        if (active) setOrder(next);
      } catch {
        // Coba lagi di interval berikutnya.
      }
    }, 5_000);

    return () => {
      active = false;
      es?.close();
      window.clearInterval(poll);
    };
  }, [order.invoice, token, isTerminal]);

  // P6: teks status "Diproses" berganti tiap 4 detik.
  useEffect(() => {
    if (order.status !== "PAID" && order.status !== "PROCESSING") return;
    const id = window.setInterval(() => setProcNoteIdx((n) => (n + 1) % 2), 4_000);
    return () => window.clearInterval(id);
  }, [order.status]);

  async function copyCode(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback: tombol tetap memberi umpan balik.
    }
    setCopied(true);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1_500);
  }

  function downloadQr() {
    if (!qrMatrix) return;
    const scale = 10;
    const pad = 20;
    const dim = qrMatrix.size * scale + pad * 2;
    const rects: string[] = [];
    for (let r = 0; r < qrMatrix.size; r++) {
      for (let c = 0; c < qrMatrix.size; c++) {
        if (qrMatrix.data[r * qrMatrix.size + c]) {
          rects.push(
            `<rect x="${pad + c * scale}" y="${pad + r * scale}" width="${scale}" height="${scale}"/>`,
          );
        }
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}"><rect width="${dim}" height="${dim}" fill="white"/><g fill="black">${rects.join("")}</g></svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `qris-${order.invoice}.svg`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1_000);
  }

  async function simulate(outcome: "PAID" | "MISMATCH" | "EXPIRED") {
    setSimState("sending");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.invoice)}/simulate-pay`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, outcome }),
      });
      if (!res.ok) {
        setSimState("error");
        return;
      }
      const fresh = await fetch(
        `/api/orders/${encodeURIComponent(order.invoice)}?t=${encodeURIComponent(token)}`,
        { cache: "no-store" },
      );
      if (fresh.ok) setOrder((await fresh.json()) as PublicOrderView);
      setSimState("idle");
    } catch {
      setSimState("error");
    }
  }

  const qrRects = useMemo(() => {
    if (!qrMatrix) return [];
    const out: { x: number; y: number }[] = [];
    for (let r = 0; r < qrMatrix.size; r++) {
      for (let c = 0; c < qrMatrix.size; c++) {
        if (qrMatrix.data[r * qrMatrix.size + c]) out.push({ x: c, y: r });
      }
    }
    return out;
  }, [qrMatrix]);

  const stepLabels = [
    t("order.steps.waiting"),
    t("order.steps.paid"),
    t("order.steps.processing"),
    t("order.steps.done"),
  ];
  const procText = procNoteIdx === 0 ? t("order.processingNotes.0") : t("order.processingNotes.1");
  const pay = order.payment;
  const totalBig = BigInt(order.total);
  const subBig = BigInt(order.subtotal);
  const feeBig = BigInt(order.fee);
  const discBig = BigInt(order.promoDiscount);

  return (
    <div className="py-7">
      {/* Header invoice & countdown */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] text-fog">{t("order.invoice")}</div>
          <div data-testid="order-invoice" className="font-mono text-[20px] font-medium">
            {order.invoice}
          </div>
        </div>
        {order.status === "AWAITING_PAYMENT" ? (
          <div className="text-right">
            <div className="mb-1 text-[13px] text-fog">{t("order.payBefore")}</div>
            <Countdown
              deadline={{ at: order.expiresAt }}
              locale={locale}
              label={t("order.payBefore")}
              hotAt={300}
            />
          </div>
        ) : null}
      </div>

      {/* Stepper status horizontal (P5) */}
      <ol
        data-testid="order-stepper"
        className="my-7 grid grid-cols-4 gap-2 max-[600px]:grid-cols-2"
      >
        {stepLabels.map((label, idx) => {
          const done = !isBranch && (idx < activeStep || (idx === 3 && order.status === "SUCCESS"));
          const now = !isBranch && idx === activeStep && order.status !== "SUCCESS";
          const branchHere = isBranch && idx === activeStep;
          return (
            <li key={label} className="relative pt-6 text-[13px]">
              <span
                aria-hidden="true"
                className={cx(
                  "absolute top-1.5 left-0 size-3 transition-transform duration-[400ms] ease-[var(--ease-snap)]",
                  done
                    ? "bg-volt"
                    : branchHere
                      ? "bg-peach"
                      : now
                        ? "animate-[pulse_1.2s_ease-in-out_infinite] bg-bone"
                        : "bg-steel",
                )}
              />
              {idx < 3 ? (
                <span
                  aria-hidden="true"
                  className={cx(
                    "absolute top-[11px] right-1.5 left-4.5 h-0.5 max-[600px]:hidden",
                    done ? "bg-volt" : "bg-steel",
                  )}
                />
              ) : null}
              <span
                className={cx(done || now ? "text-bone" : branchHere ? "text-peach" : "text-fog")}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="grid grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-start gap-6 max-[960px]:grid-cols-1">
        {/* Panel kiri: instruksi pembayaran atau status */}
        <div className="space-y-4">
          {order.status === "AWAITING_PAYMENT" && pay ? (
            <section className="cf" aria-label={pay.methodName[locale]}>
              <div className="in p-7 max-[600px]:p-5">
                {pay.group === "QRIS" || pay.group === "EWALLET" ? (
                  <div className="grid grid-cols-[auto_1fr] items-center gap-7 max-[960px]:grid-cols-1 max-[960px]:justify-items-center max-[960px]:text-center">
                    <div className="relative size-[260px] bg-bone p-3.5 max-[600px]:size-[220px]">
                      {qrMatrix ? (
                        <svg
                          viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
                          role="img"
                          aria-label={`QR ${order.invoice}`}
                          className="size-full animate-[qr-reveal_600ms_linear_forwards] fill-void"
                        >
                          {qrRects.map((pt, i) => (
                            <rect key={i} x={pt.x} y={pt.y} width="1" height="1" />
                          ))}
                        </svg>
                      ) : null}
                      <span className="pointer-events-none absolute -top-2 -left-2 size-[22px] animate-[pulse_1.6s_ease-in-out_infinite] border-t-2 border-l-2 border-volt" />
                      <span className="pointer-events-none absolute -top-2 -right-2 size-[22px] animate-[pulse_1.6s_ease-in-out_infinite] border-t-2 border-r-2 border-volt" />
                      <span className="pointer-events-none absolute -bottom-2 -left-2 size-[22px] animate-[pulse_1.6s_ease-in-out_infinite] border-b-2 border-l-2 border-volt" />
                      <span className="pointer-events-none absolute -right-2 -bottom-2 size-[22px] animate-[pulse_1.6s_ease-in-out_infinite] border-r-2 border-b-2 border-volt" />
                    </div>
                    <div>
                      <span className="t-micro text-fog">{pay.methodName[locale]}</span>
                      <div className="num mt-1.5 mb-4 text-[36px] leading-[42px] font-bold tracking-[-0.02em] max-[600px]:text-[28px]">
                        {formatMoney(totalBig, locale)}
                      </div>
                      <p className="mb-4 text-[13px] leading-5 text-fog">
                        {pay.group === "EWALLET"
                          ? t("order.ewallet.note", { method: pay.methodName[locale] })
                          : t("order.qris.scan")}
                      </p>
                      <div className="flex flex-wrap gap-2 max-[960px]:justify-center">
                        <Button variant="secondary" size="sm" onClick={downloadQr}>
                          <Download size={16} aria-hidden="true" />
                          {t("order.qris.download")}
                        </Button>
                        {pay.deeplink ? (
                          <a
                            href={pay.deeplink}
                            className={buttonClasses({ variant: "primary", size: "sm" })}
                          >
                            <ExternalLink size={16} aria-hidden="true" />
                            {t("order.ewallet.openApp", { method: pay.methodName[locale] })}
                          </a>
                        ) : null}
                      </div>
                      <p className="mt-3.5 text-[12px] text-fog">{t("order.autoUpdate")}</p>
                    </div>
                  </div>
                ) : pay.group === "VA" ? (
                  <div>
                    <span className="t-micro text-fog">{pay.methodName[locale]}</span>
                    <div className="num mt-1.5 mb-4 text-[36px] leading-[42px] font-bold tracking-[-0.02em] max-[600px]:text-[28px]">
                      {formatMoney(totalBig, locale)}
                    </div>
                    <div className="text-[13px] text-fog">{t("order.va.number")}</div>
                    <div className="mt-2 flex items-center gap-3 border border-steel bg-graphite px-3.5 py-3">
                      <span
                        data-testid="va-number"
                        className="font-mono text-[18px] tracking-wider"
                      >
                        {pay.vaNumber}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="ml-auto"
                        onClick={() => copyCode(pay.vaNumber)}
                      >
                        {copied ? (
                          <Check size={16} className="text-volt" aria-hidden="true" />
                        ) : (
                          <Copy size={16} aria-hidden="true" />
                        )}
                        <span>{copied ? t("common.copied") : t("common.copy")}</span>
                      </Button>
                    </div>
                    <div className="mt-5 border-t border-steel">
                      <details className="group border-b border-steel" open>
                        <summary className="flex h-12 cursor-pointer list-none items-center justify-between font-medium">
                          <span>{t("order.va.mbanking")}</span>
                          <ChevronDown
                            size={18}
                            className="text-fog transition-transform duration-[220ms] group-open:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <ol className="list-decimal space-y-1 pb-4 pl-5 text-[14px] text-fog">
                          <li>{t("order.va.mbankingSteps.0")}</li>
                          <li>{t("order.va.mbankingSteps.1")}</li>
                          <li>{t("order.va.mbankingSteps.2")}</li>
                        </ol>
                      </details>
                      <details className="group border-b border-steel">
                        <summary className="flex h-12 cursor-pointer list-none items-center justify-between font-medium">
                          <span>{t("order.va.atm")}</span>
                          <ChevronDown
                            size={18}
                            className="text-fog transition-transform duration-[220ms] group-open:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <ol className="list-decimal space-y-1 pb-4 pl-5 text-[14px] text-fog">
                          <li>{t("order.va.atmSteps.0")}</li>
                          <li>{t("order.va.atmSteps.1")}</li>
                        </ol>
                      </details>
                    </div>
                  </div>
                ) : (
                  <div>
                    <span className="t-micro text-fog">{pay.methodName[locale]}</span>
                    <div className="num mt-1.5 mb-4 text-[36px] leading-[42px] font-bold tracking-[-0.02em] max-[600px]:text-[28px]">
                      {formatMoney(totalBig, locale)}
                    </div>
                    <div className="text-[13px] text-fog">{t("order.retail.codeLabel")}</div>
                    <div className="mt-2 flex items-center gap-3 border border-steel bg-graphite px-3.5 py-3">
                      <span className="font-mono text-[18px] tracking-wider">{pay.payCode}</span>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="ml-auto"
                        onClick={() => copyCode(pay.payCode)}
                      >
                        {copied ? (
                          <Check size={16} className="text-volt" aria-hidden="true" />
                        ) : (
                          <Copy size={16} aria-hidden="true" />
                        )}
                        <span>{copied ? t("common.copied") : t("common.copy")}</span>
                      </Button>
                    </div>
                    <p className="mt-3 text-[13px] text-fog">{t("order.retail.note")}</p>
                  </div>
                )}
              </div>
            </section>
          ) : order.status === "PAID" ||
            order.status === "PROCESSING" ||
            order.status === "MANUAL_QUEUE" ? (
            <section className="cf">
              <div className="in p-7">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="size-3 animate-[pulse_1.2s_ease-in-out_infinite] bg-volt"
                  />
                  <h1 data-testid="order-status-title" className="t-h2">
                    {t("order.paid.title")}
                  </h1>
                </div>
                <p className="mt-2 text-[14px] text-fog">{t("order.paid.message")}</p>
                <p className="mt-4 border-t border-steel pt-3 text-[13px] text-bone">{procText}</p>
              </div>
            </section>
          ) : order.status === "SUCCESS" ? (
            <section className="cf">
              <div className="in p-7 text-center">
                <div className="mx-auto mb-4 grid size-14 place-items-center border-2 border-volt text-volt">
                  <Check size={28} strokeWidth={2.5} aria-hidden="true" />
                </div>
                <h1 data-testid="order-status-title" className="t-h2">
                  {t("order.success.title")}
                </h1>
                <p className="mt-2 text-[14px] text-fog">{t("order.success.message")}</p>
                {order.gameSlug ? (
                  <div className="mt-5">
                    <Link
                      href={localePath(locale, `/topup/${order.gameSlug}`)}
                      className={buttonClasses({ variant: "primary" })}
                    >
                      {t("order.success.buyAgain")}
                    </Link>
                  </div>
                ) : null}
              </div>
            </section>
          ) : (
            <section className="cf">
              <div className="in p-7">
                <div className="flex items-center gap-3 text-peach">
                  <AlertTriangle size={20} aria-hidden="true" />
                  <h1 data-testid="order-status-title" className="t-h2">
                    {t(`order.branch.${order.status as "ON_HOLD"}.title`)}
                  </h1>
                </div>
                <p className="mt-2 text-[14px] text-fog">
                  {t(`order.branch.${order.status as "ON_HOLD"}.message`)}
                </p>
                {order.gameSlug ? (
                  <div className="mt-5">
                    <Link
                      href={localePath(locale, `/topup/${order.gameSlug}`)}
                      className={buttonClasses({ variant: "secondary" })}
                    >
                      {t("order.reorder")}
                    </Link>
                  </div>
                ) : null}
              </div>
            </section>
          )}

          {/* Mode Uji Sandbox (hanya non-production + SANDBOX_FAKE) */}
          {sandboxSimAllowed &&
          pay?.gateway === "SANDBOX_FAKE" &&
          order.status === "AWAITING_PAYMENT" ? (
            <section
              data-testid="sandbox-panel"
              className="border border-dashed border-steel bg-graphite p-5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <FlaskConical size={16} className="text-volt" aria-hidden="true" />
                <span className="t-micro border border-volt px-1.5 py-0.5 text-volt">
                  {t("order.sandbox.badge")}
                </span>
                <strong className="text-[14px] font-semibold">{t("order.sandbox.title")}</strong>
              </div>
              <p className="mt-2 text-[13px] text-fog">{t("order.sandbox.hint")}</p>
              <div className="mt-3.5 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  data-testid="sandbox-pay"
                  loading={simState === "sending"}
                  loadingLabel={t("order.sandbox.sending")}
                  onClick={() => simulate("PAID")}
                >
                  {t("order.sandbox.payExact")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="sandbox-mismatch"
                  disabled={simState === "sending"}
                  onClick={() => simulate("MISMATCH")}
                >
                  {t("order.sandbox.payMismatch")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="sandbox-expire"
                  disabled={simState === "sending"}
                  onClick={() => simulate("EXPIRED")}
                >
                  {t("order.sandbox.expire")}
                </Button>
              </div>
              {simState === "error" ? (
                <p className="mt-2 text-[13px] text-peach">{t("order.sandbox.error")}</p>
              ) : null}
            </section>
          ) : null}
        </div>

        {/* Panel kanan: detail pesanan */}
        <aside className="cf">
          <div className="in p-5">
            <h2 className="t-micro mb-3 text-fog">{t("order.details.title")}</h2>
            <dl className="divide-y divide-steel border-y border-steel text-[14px]">
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-fog">{t("order.details.game")}</dt>
                <dd className="text-right font-medium">{order.gameName[locale]}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-fog">{t("order.details.product")}</dt>
                <dd className="text-right font-medium">{order.skuName[locale]}</dd>
              </div>
              {order.accountSummary ? (
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-fog">{t("order.details.account")}</dt>
                  <dd className="text-right font-medium">
                    {order.nickname
                      ? `${order.nickname} · ${order.accountSummary}`
                      : order.accountSummary}
                  </dd>
                </div>
              ) : null}
              {pay ? (
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-fog">{t("order.details.method")}</dt>
                  <dd className="text-right font-medium">{pay.methodName[locale]}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-fog">{t("order.details.subtotal")}</dt>
                <dd className="num font-medium">{formatMoney(subBig, locale)}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-fog">{t("order.details.fee")}</dt>
                <dd className="num font-medium">{formatMoney(feeBig, locale)}</dd>
              </div>
              {discBig > 0n ? (
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-fog">{t("order.details.discount")}</dt>
                  <dd className="num font-medium text-peach">-{formatMoney(discBig, locale)}</dd>
                </div>
              ) : null}
              <div className="flex items-end justify-between gap-4 py-2.5">
                <dt className="text-fog">{t("order.details.total")}</dt>
                <dd data-testid="order-total" className="num text-[22px] leading-7 font-bold">
                  {formatMoney(totalBig, locale)}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
