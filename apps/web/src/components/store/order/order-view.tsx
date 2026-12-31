"use client";

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Coins,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
  MessageSquare,
  RefreshCw,
  Star,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button, buttonClasses } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Countdown } from "@/components/ui/countdown";
import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";
import { formatDateTimeWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { waLink } from "@/lib/wa";
import type { PublicOrderView } from "@/server/orders/queries";

import { RefundBox } from "./refund-box";
import { CountUpInt, SuccessBurst } from "./success-burst";
import { ItemIcon } from "../item-icon";
import { PayLogo } from "../pay-logo";
import { contentLocale } from "@/i18n/config";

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
  sandboxFulfillAllowed,
}: {
  initialOrder: PublicOrderView;
  token: string;
  locale: Locale;
  qrMatrix: QrMatrix | null;
  sandboxSimAllowed: boolean;
  sandboxFulfillAllowed: boolean;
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

  // Feedback R11: bayar ulang order kedaluwarsa → order baru (data sama, harga terkini).
  const [repay, setRepay] = useState<"idle" | "sending" | "error">("idle");
  async function repayOrder() {
    setRepay("sending");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.invoice)}/repay`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, locale }),
      });
      const data = (await res.json().catch(() => null)) as { redirectUrl?: string } | null;
      if (res.ok && data?.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }
      setRepay("error");
    } catch {
      setRepay("error");
    }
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

  async function simulateFulfill(
    action: "CALLBACK_SUCCESS" | "CALLBACK_FAILED" | "DISPATCH_OUTBOX",
  ) {
    setSimState("sending");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.invoice)}/simulate-fulfill`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, action }),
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

  const totalDelivered = (order.itemSummary.baseQty + order.itemSummary.bonusQty) * order.qty;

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
  const pointsDiscBig = BigInt(order.pointsDiscount);
  const loginWaHref = waLink(
    order.loginWhatsapp ?? "",
    t("order.gameLogin.waText", {
      invoice: order.invoice,
      item: `${order.gameName[contentLocale(locale)]} - ${order.skuName[contentLocale(locale)]}`,
    }),
  );

  return (
    <div className="py-7">
      {/* Header invoice & countdown */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] text-fog">{t("order.invoice")}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <div
              data-testid="order-invoice"
              className="font-mono text-[20px] font-medium max-[600px]:text-[18px]"
            >
              {order.invoice}
            </div>
            <CopyButton
              value={order.invoice}
              label={t("order.invoice")}
              locale={locale}
              testId="copy-invoice"
            />
          </div>
        </div>
        {order.status === "AWAITING_PAYMENT" ? (
          // HP: satu baris selebar layar (label kiri, hitung mundur kanan) agar tidak menggantung.
          <div className="text-right max-[600px]:flex max-[600px]:w-full max-[600px]:items-center max-[600px]:justify-between max-[600px]:gap-3 max-[600px]:border max-[600px]:border-steel max-[600px]:bg-carbon max-[600px]:px-3.5 max-[600px]:py-2.5">
            <div className="mb-1 text-[13px] text-fog max-[600px]:mb-0 max-[600px]:text-left">
              {t("order.payBefore")}
            </div>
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
      <ol data-testid="order-stepper" className="my-7 grid grid-cols-4">
        {stepLabels.map((label, idx) => {
          const done = !isBranch && (idx < activeStep || (idx === 3 && order.status === "SUCCESS"));
          const now = !isBranch && idx === activeStep && order.status !== "SUCCESS";
          const branchHere = isBranch && idx === activeStep;
          const success = order.status === "SUCCESS";
          // Garis ke langkah berikutnya menyala bila langkah berikutnya sudah/ sedang berjalan.
          const lineOn = !isBranch && (idx < activeStep || success);
          return (
            <li
              key={label}
              className="relative flex flex-col items-center text-center text-[13px] leading-5 max-[600px]:text-[11px] max-[600px]:leading-4"
            >
              {idx < 3 ? (
                <span
                  aria-hidden="true"
                  className={cx(
                    "absolute top-[13px] right-[calc(-50%+18px)] left-[calc(50%+18px)] h-0.5 overflow-hidden max-[600px]:top-[11px] max-[600px]:right-[calc(-50%+15px)] max-[600px]:left-[calc(50%+15px)]",
                    lineOn ? (success ? "bg-success" : "bg-volt") : "bg-steel",
                  )}
                >
                  {lineOn ? <span className="step-shine absolute inset-0" /> : null}
                </span>
              ) : null}
              <span
                aria-hidden="true"
                className={cx(
                  "relative grid size-7 place-items-center text-[12px] font-bold transition-transform duration-[400ms] ease-[var(--ease-snap)] max-[600px]:size-6",
                  done
                    ? success
                      ? "bg-success text-void"
                      : "bg-volt text-volt-ink"
                    : branchHere
                      ? "bg-peach text-void"
                      : now
                        ? "animate-[pulse_1.2s_ease-in-out_infinite] border-2 border-bone text-bone"
                        : "border border-steel bg-graphite text-fog",
                )}
              >
                {done ? <Check size={15} strokeWidth={3} /> : idx + 1}
              </span>
              <span
                className={cx(
                  "mt-2 px-1",
                  done || now ? "font-semibold text-bone" : branchHere ? "text-peach" : "text-fog",
                )}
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
          {order.loginWhatsapp !== null &&
          ["PAID", "PROCESSING", "MANUAL_QUEUE", "ON_HOLD"].includes(order.status) ? (
            <section
              data-testid="game-login-card"
              className="border border-gold/40 bg-gold-tint p-5"
              aria-labelledby="game-login-title"
            >
              <h2 id="game-login-title" className="t-h3">
                {t("order.gameLogin.title")}
              </h2>
              <p className="mt-2 text-[14px] text-fog">{t("order.gameLogin.message")}</p>
              {loginWaHref ? (
                <a
                  href={loginWaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cx(buttonClasses({ variant: "primary", size: "sm" }), "mt-4")}
                >
                  <MessageSquare size={16} aria-hidden="true" />
                  {t("order.gameLogin.button")}
                </a>
              ) : (
                <p className="mt-3 text-[14px]">{t("order.gameLogin.noNumber")}</p>
              )}
            </section>
          ) : null}
          {order.status === "AWAITING_PAYMENT" && pay ? (
            <section className="cf" aria-label={pay.methodName[contentLocale(locale)]}>
              <div className="in p-7 max-[600px]:p-5">
                {pay.group === "QRIS" || pay.group === "EWALLET" ? (
                  <div className="grid grid-cols-[auto_1fr] items-center gap-7 max-[960px]:grid-cols-1 max-[960px]:justify-items-center max-[960px]:text-center">
                    <div className="relative size-[260px] bg-bone p-3.5 max-[600px]:size-[220px] max-[600px]:mt-3">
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
                      <span className="t-micro text-fog">
                        {pay.methodName[contentLocale(locale)]}
                      </span>
                      <div className="num mt-1.5 mb-4 text-[36px] leading-[42px] font-bold tracking-[-0.02em] max-[600px]:text-[28px]">
                        {formatMoney(totalBig, locale)}
                      </div>
                      <p className="mb-4 text-[13px] leading-5 text-fog">
                        {pay.group === "EWALLET"
                          ? t("order.ewallet.note", {
                              method: pay.methodName[contentLocale(locale)],
                            })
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
                            {t("order.ewallet.openApp", {
                              method: pay.methodName[contentLocale(locale)],
                            })}
                          </a>
                        ) : null}
                      </div>
                      <p className="mt-3.5 text-[12px] text-fog">{t("order.autoUpdate")}</p>
                    </div>
                  </div>
                ) : pay.group === "VA" ? (
                  <div>
                    <span className="t-micro text-fog">
                      {pay.methodName[contentLocale(locale)]}
                    </span>
                    <div className="num mt-1.5 mb-4 text-[36px] leading-[42px] font-bold tracking-[-0.02em] max-[600px]:text-[28px]">
                      {formatMoney(totalBig, locale)}
                    </div>
                    <div className="text-[13px] text-fog">{t("order.va.number")}</div>
                    <div className="mt-2 flex items-center gap-3 border border-steel bg-graphite px-3.5 py-3">
                      <span
                        data-testid="va-number"
                        className="min-w-0 font-mono text-[18px] tracking-wider [overflow-wrap:anywhere] max-[600px]:text-[16px] max-[600px]:tracking-normal"
                      >
                        {pay.vaNumber}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="ml-auto flex-none"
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
                    <span className="t-micro text-fog">
                      {pay.methodName[contentLocale(locale)]}
                    </span>
                    <div className="num mt-1.5 mb-4 text-[36px] leading-[42px] font-bold tracking-[-0.02em] max-[600px]:text-[28px]">
                      {formatMoney(totalBig, locale)}
                    </div>
                    <div className="text-[13px] text-fog">{t("order.retail.codeLabel")}</div>
                    <div className="mt-2 flex items-center gap-3 border border-steel bg-graphite px-3.5 py-3">
                      <span className="min-w-0 font-mono text-[18px] tracking-wider [overflow-wrap:anywhere] max-[600px]:text-[16px] max-[600px]:tracking-normal">
                        {pay.payCode}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="ml-auto flex-none"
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
          ) : order.status === "MANUAL_QUEUE" ? (
            <section className="cf">
              <div className="in p-7 max-[600px]:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="size-3 animate-[pulse_1.2s_ease-in-out_infinite] bg-volt"
                    />
                    <h1 data-testid="order-status-title" className="t-h2">
                      {t("order.manualQueue.title")}
                    </h1>
                  </div>
                  {order.manualQueue?.position ? (
                    <span
                      data-testid="manual-queue-position"
                      className="num border border-volt bg-void px-2.5 py-1 text-[13px] font-semibold text-volt"
                    >
                      {t("order.manualQueue.position", { pos: order.manualQueue.position })}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[14px] text-fog">{t("order.manualQueue.message")}</p>
                {order.manualQueue ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-steel pt-3.5 text-[13px]">
                    <div className="flex items-center gap-2 text-bone">
                      <Clock size={15} className="text-volt" aria-hidden="true" />
                      <span>{t("order.manualQueue.slaLabel")}</span>
                    </div>
                    <span data-testid="manual-queue-sla" className="num text-fog">
                      {formatDateTimeWib(new Date(order.manualQueue.slaDueAt))}
                    </span>
                  </div>
                ) : null}
                {order.manualQueue?.notes ? (
                  <p className="mt-3 border border-steel bg-graphite px-3 py-2 text-[13px] text-bone">
                    {order.manualQueue.notes}
                  </p>
                ) : null}
                {order.timeline.length > 0 ? (
                  <div className="mt-4 border-t border-steel pt-3.5">
                    <div className="t-micro mb-2 text-fog">{t("order.manualQueue.timeline")}</div>
                    <ol className="space-y-1.5 text-[13px]">
                      {order.timeline.slice(-5).map((ev) => (
                        <li
                          key={ev.id}
                          className="flex animate-[float-up_220ms_var(--ease-out)_both] items-start justify-between gap-3 text-fog"
                        >
                          <span className="text-bone">
                            {t(
                              `order.timeline.${
                                (
                                  [
                                    "PAID",
                                    "FULFILL_STARTED",
                                    "FULFILL_RETRY",
                                    "FULFILL_FAILED",
                                    "FULFILL_SUCCESS",
                                    "MANUAL_QUEUED",
                                    "MANUAL_TASK_UPDATED",
                                    "MANUAL_ON_HOLD",
                                    "MANUAL_SUCCESS",
                                    "MANUAL_FAILED",
                                    "FULFILL_TIMEOUT_ALERT",
                                  ] as const
                                ).includes(ev.type as "PAID")
                                  ? (ev.type as "PAID")
                                  : "OTHER"
                              }`,
                            )}
                            {ev.note ? (
                              <span className="ml-2 border-l border-steel pl-2">{ev.note}</span>
                            ) : null}
                          </span>
                          <span className="num shrink-0 text-[12px]">
                            {formatDateTimeWib(new Date(ev.createdAt))}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
              </div>
            </section>
          ) : order.status === "PAID" || order.status === "PROCESSING" ? (
            <section className="cf">
              <div className="in p-7 max-[600px]:p-5">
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
            <section
              data-testid="order-success"
              className="animate-[open-mid_320ms_var(--ease-out)_both] space-y-4"
            >
              <div className="cf">
                <div className="in success-shine relative overflow-hidden">
                  <p
                    data-testid="order-success-badge"
                    className="relative flex items-center justify-center gap-1.5 bg-success px-4 py-2 text-[12px] font-semibold tracking-wide text-void uppercase"
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    {t("order.success.badge")}
                  </p>
                  <div className="relative p-7 max-[600px]:p-5">
                    <SuccessBurst />
                    <div className="relative text-center">
                      <div className="success-glow mx-auto grid size-14 place-items-center bg-success text-void">
                        <svg viewBox="0 0 28 28" className="size-7" fill="none" aria-hidden="true">
                          <path
                            d="M6 14.5L11.5 20L22 8.5"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="square"
                            strokeLinejoin="miter"
                            strokeDasharray="36"
                            strokeDashoffset="36"
                            className="animate-[draw_320ms_var(--ease-out)_120ms_both]"
                          />
                        </svg>
                      </div>
                      <h1 data-testid="order-status-title" className="t-h2 mt-4">
                        {t("order.success.title")}
                      </h1>
                      <p className="mt-1 text-[14px] text-fog">{t("order.success.message")}</p>
                    </div>

                    {/* Ringkasan hasil: item & poin berdampingan dalam kotak sama besar; angka panjang → bertumpuk. */}
                    {totalDelivered > 0 || order.pointsEarned > 0 ? (
                      <dl className="relative mt-5 flex flex-wrap gap-px border border-steel bg-steel">
                        {totalDelivered > 0 ? (
                          <div className="flex min-w-max grow basis-[calc(50%-1px)] flex-col items-center gap-1.5 bg-graphite px-3 py-3.5 text-center">
                            <dt className="text-[12px] leading-4 text-fog">
                              {t("order.success.itemLabel")}
                            </dt>
                            <dd className="num flex h-10 items-center gap-2.5 text-[22px] leading-7 font-bold text-success">
                              <ItemIcon spec={order.itemIcon} qty={totalDelivered} size={40} />
                              <span>
                                +<CountUpInt value={totalDelivered} />
                              </span>
                            </dd>
                          </div>
                        ) : null}
                        {order.pointsEarned > 0 ? (
                          <div
                            data-testid="order-points-earned"
                            className="flex min-w-max grow basis-[calc(50%-1px)] flex-col items-center gap-1.5 bg-graphite px-3 py-3.5 text-center"
                          >
                            <dt className="text-[12px] leading-4 text-fog">
                              {t("order.success.pointsLabel")}
                            </dt>
                            <dd className="num flex h-10 items-center gap-2 text-[22px] leading-7 font-bold text-gold">
                              <Coins size={24} aria-hidden="true" />
                              <span>+{formatInteger(order.pointsEarned, locale)}</span>
                            </dd>
                          </div>
                        ) : null}
                      </dl>
                    ) : null}

                    {order.serial ? (
                      <div className="relative mt-3 flex items-center justify-between gap-3 border border-steel bg-graphite px-3.5 py-3">
                        <div className="min-w-0">
                          <div className="text-[12px] leading-4 text-fog">
                            {t("order.success.serialLabel")}
                          </div>
                          <code
                            data-testid="order-serial"
                            className="mt-1 block font-mono text-[14px] break-all text-bone"
                          >
                            {order.serial}
                          </code>
                        </div>
                        <CopyButton
                          value={order.serial}
                          label={t("order.success.serialLabel")}
                          locale={locale}
                        />
                      </div>
                    ) : null}
                    {order.proofUrl ? (
                      <div className="relative mt-3 border border-steel bg-graphite p-3.5">
                        <div className="mb-2 text-[12px] leading-4 text-fog">
                          {t("order.success.proofLabel")}
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          data-testid="order-proof"
                          src={order.proofUrl}
                          alt={t("order.success.proofAlt")}
                          className="max-h-56 w-full border border-steel object-contain"
                        />
                      </div>
                    ) : null}
                    {order.gameSlug ? (
                      <Link
                        href={localePath(locale, `/topup/${order.gameSlug}`)}
                        className={cx(
                          buttonClasses({ variant: "primary" }),
                          "relative mt-5 w-full",
                        )}
                      >
                        {t("order.success.buyAgain")}
                      </Link>
                    ) : null}
                    {order.completedAt ? (
                      <p className="num relative mt-3 text-center text-[12px] text-fog">
                        {t("order.success.completedAt", {
                          time: formatDateTimeWib(new Date(order.completedAt)),
                        })}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
              {order.review ? (
                <div className="border border-steel bg-carbon p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="t-micro text-volt">{t("order.review.submittedTitle")}</span>
                    <span className="text-[12px] text-fog">{order.review.authorMask}</span>
                  </div>
                  <div
                    role="img"
                    className="mt-2 flex items-center gap-1"
                    aria-label={`${order.review.rating}/5`}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={16}
                        className={
                          star <= order.review!.rating ? "fill-gold text-gold" : "text-steel"
                        }
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  {order.review.comment ? (
                    <p className="mt-2 text-[14px] text-bone">{order.review.comment}</p>
                  ) : null}
                </div>
              ) : order.canReview ? (
                <OrderReviewBox
                  invoice={order.invoice}
                  token={token}
                  locale={locale}
                  onSubmitted={(review) =>
                    setOrder((prev) => ({
                      ...prev,
                      canReview: false,
                      review,
                    }))
                  }
                />
              ) : null}
            </section>
          ) : (
            <section
              className={cx(
                "cf",
                order.status === "FAILED" && "animate-[shake-x_300ms_ease-in-out_1]",
              )}
            >
              <div className="in p-7 max-[600px]:p-5">
                <div className="flex items-center gap-3 text-peach">
                  {order.status === "FAILED" ? (
                    <span className="grid size-9 shrink-0 place-items-center border-2 border-peach">
                      <svg viewBox="0 0 20 20" className="size-4" fill="none" aria-hidden="true">
                        <path
                          d="M5 5L15 15M15 5L5 15"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeDasharray="30"
                          strokeDashoffset="30"
                          className="animate-[draw_260ms_var(--ease-out)_both]"
                        />
                      </svg>
                    </span>
                  ) : (
                    <AlertTriangle size={20} aria-hidden="true" />
                  )}
                  <h1 data-testid="order-status-title" className="t-h2">
                    {t(`order.branch.${order.status as "ON_HOLD"}.title`)}
                  </h1>
                </div>
                <p className="mt-2.5 text-[14px] text-fog">
                  {order.status === "FAILED" && order.fulfillmentErrorKind === "INVALID_TARGET"
                    ? t("order.branch.FAILED.invalidTarget")
                    : t(`order.branch.${order.status as "ON_HOLD"}.message`)}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {order.status === "EXPIRED" ? (
                    <Button
                      data-testid="repay"
                      title={t("order.repay.note")}
                      onClick={repayOrder}
                      loading={repay === "sending"}
                      loadingLabel={t("order.repay.sending")}
                    >
                      <RefreshCw size={15} aria-hidden="true" />
                      {t("order.repay.cta")}
                    </Button>
                  ) : null}
                  {order.gameSlug ? (
                    <Link
                      href={localePath(locale, `/topup/${order.gameSlug}`)}
                      className={buttonClasses({ variant: "secondary" })}
                    >
                      {t("order.reorder")}
                    </Link>
                  ) : null}
                  {order.status === "FAILED" || order.status === "ON_HOLD" ? (
                    <Link
                      data-testid="contact-cs"
                      href={localePath(
                        locale,
                        `/contact?invoice=${encodeURIComponent(order.invoice)}`,
                      )}
                      className={buttonClasses({ variant: "primary" })}
                    >
                      <MessageSquare size={15} aria-hidden="true" />
                      {t("order.contactCs")}
                    </Link>
                  ) : null}
                </div>
                {repay === "error" ? (
                  <p role="alert" className="mt-3 text-[13px] leading-5 text-peach">
                    {t("order.repay.error")}
                  </p>
                ) : null}
              </div>
            </section>
          )}

          <RefundBox order={order} token={token} locale={locale} onSubmitted={setOrder} />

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

          {sandboxFulfillAllowed &&
          (order.status === "PAID" ||
            (order.status === "PROCESSING" && order.fulfillmentStatus === "SENT")) ? (
            <section
              data-testid="sandbox-fulfill-panel"
              className="border border-dashed border-steel bg-graphite p-5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <FlaskConical size={16} className="text-volt" aria-hidden="true" />
                <span className="t-micro border border-volt px-1.5 py-0.5 text-volt">
                  {t("order.sandbox.badge")}
                </span>
                <strong className="text-[14px] font-semibold">
                  {t("order.sandbox.fulfillTitle")}
                </strong>
              </div>
              <p className="mt-2 text-[13px] text-fog">{t("order.sandbox.fulfillHint")}</p>
              <div className="mt-3.5 flex flex-wrap gap-2">
                {order.status === "PAID" ? (
                  <Button
                    size="sm"
                    data-testid="sandbox-dispatch"
                    loading={simState === "sending"}
                    loadingLabel={t("order.sandbox.sending")}
                    onClick={() => simulateFulfill("DISPATCH_OUTBOX")}
                  >
                    {t("order.sandbox.dispatchNow")}
                  </Button>
                ) : (
                  <>
                    <Button
                      size="sm"
                      data-testid="sandbox-fulfill-success"
                      loading={simState === "sending"}
                      loadingLabel={t("order.sandbox.sending")}
                      onClick={() => simulateFulfill("CALLBACK_SUCCESS")}
                    >
                      {t("order.sandbox.callbackSuccess")}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      data-testid="sandbox-fulfill-fail"
                      disabled={simState === "sending"}
                      onClick={() => simulateFulfill("CALLBACK_FAILED")}
                    >
                      {t("order.sandbox.callbackFail")}
                    </Button>
                  </>
                )}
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
            {/* Feedback klien Maple: kartu item berikon + akun & metode dengan logo — tidak kaku. */}
            <div
              data-testid="order-item-card"
              className="flex items-center gap-3.5 border border-steel bg-graphite p-3.5"
            >
              <span className="grid size-12 flex-none place-items-center border border-steel bg-void">
                <ItemIcon
                  spec={order.itemIcon}
                  qty={order.itemSummary.baseQty + order.itemSummary.bonusQty}
                  size={42}
                />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[16px] leading-6 font-semibold">
                  {order.skuName[contentLocale(locale)]}
                </p>
                <p className="truncate text-[13px] leading-5 text-fog">
                  {order.gameName[contentLocale(locale)]}
                </p>
              </div>
            </div>
            <dl className="mt-3 space-y-1 text-[14px]">
              {order.accountSummary ? (
                <div className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-fog">{t("order.details.account")}</dt>
                  <dd className="min-w-0 text-right">
                    <span className="block truncate font-semibold">
                      {order.nickname || order.accountSummary}
                    </span>
                    {order.nickname ? (
                      <span className="num block truncate text-[12px] text-fog">
                        ID {order.accountSummary}
                      </span>
                    ) : null}
                  </dd>
                </div>
              ) : null}
              {pay ? (
                <div className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-fog">{t("order.details.method")}</dt>
                  <dd className="flex items-center gap-2.5 font-medium">
                    <PayLogo name={pay.methodName[contentLocale(locale)]} logoUrl={pay.logoUrl} />
                    <span>{pay.methodName[contentLocale(locale)]}</span>
                  </dd>
                </div>
              ) : null}
            </dl>
            <dl className="mt-2 space-y-0.5 border-t border-dashed border-steel pt-3 text-[14px]">
              <div className="flex justify-between gap-4 py-1">
                <dt className="text-fog">{t("order.details.subtotal")}</dt>
                <dd className="num font-medium">{formatMoney(subBig, locale)}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1">
                <dt className="text-fog">{t("order.details.fee")}</dt>
                <dd className="num font-medium">{formatMoney(feeBig, locale)}</dd>
              </div>
              {discBig > 0n ? (
                <div className="flex justify-between gap-4 py-1">
                  <dt className="text-fog">{t("order.details.discount")}</dt>
                  <dd className="num font-medium text-peach">-{formatMoney(discBig, locale)}</dd>
                </div>
              ) : null}
              {pointsDiscBig > 0n ? (
                <div className="flex justify-between gap-4 py-1">
                  <dt className="text-fog">{t("order.details.pointsDiscount")}</dt>
                  <dd className="num font-medium text-gold">
                    -{formatMoney(pointsDiscBig, locale)}
                  </dd>
                </div>
              ) : null}
              <div className="mt-2 flex items-end justify-between gap-4 border-t border-steel pt-3">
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

function OrderReviewBox({
  invoice,
  token,
  locale,
  onSubmitted,
}: {
  invoice: string;
  token: string;
  locale: Locale;
  onSubmitted: (review: NonNullable<PublicOrderView["review"]>) => void;
}) {
  const t = createTranslator(locale);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(invoice)}/review`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rating, comment, token }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        review?: NonNullable<PublicOrderView["review"]>;
      };
      if (!res.ok || !data.ok || !data.review) {
        setError(
          data.code === "ALREADY_REVIEWED"
            ? t("order.review.alreadyReviewed")
            : t("order.review.error"),
        );
        return;
      }
      onSubmitted(data.review);
    } catch {
      setError(t("order.review.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border border-steel bg-carbon p-5">
      <h2 className="t-micro text-bone">{t("order.review.title")}</h2>
      <p className="mt-1 text-[13px] text-fog">{t("order.review.subtitle")}</p>
      <div
        className="mt-3 flex items-center gap-1.5"
        role="group"
        aria-label={t("order.review.ratingLabel")}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            aria-label={t("order.review.starAria", { n: star })}
            aria-pressed={rating >= star}
            className="grid size-8 place-items-center border border-steel bg-void transition-colors hover:border-volt"
          >
            <Star
              size={16}
              className={star <= rating ? "fill-gold text-gold" : "text-fog"}
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
      <textarea
        rows={3}
        maxLength={300}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder={t("order.review.placeholder")}
        className="mt-3 w-full border border-steel bg-void p-3 text-[13px] text-bone outline-none focus:border-volt placeholder:text-ash"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-[11px] text-fog">{comment.length}/300</span>
        <Button type="button" size="sm" disabled={busy} onClick={submit}>
          {busy ? t("order.review.submitting") : t("order.review.submit")}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-[12px] text-crimson">
          {error}
        </p>
      ) : null}
    </div>
  );
}
