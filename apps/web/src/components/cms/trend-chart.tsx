"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatInteger } from "@/lib/format";

export type TrendPoint = { label: string; values: readonly number[]; texts: readonly string[] };

const H = 220;
const PAD = { l: 44, r: 12, t: 12, b: 26 };
const LINE = ["stroke-volt", "stroke-fog"] as const;
const DOT = ["fill-volt", "fill-fog"] as const;

/** Batas atas sumbu yang enak dibaca; setengahnya selalu bilangan bulat (kecuali 1). */
function niceMax(value: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return [1, 2, 4, 6, 8, 10].map((m) => m * step).find((v) => v >= value) ?? 10 * step;
}

/**
 * Grafik garis maksimal dua seri dengan satu sumbu: seri pertama ungu, kedua abu putus-putus.
 * Arahkan kursor, sentuh, atau pakai panah kiri/kanan untuk membaca angka tiap titik.
 */
export function TrendChart({
  points,
  names,
  label,
  hint,
  locale,
}: {
  points: readonly TrendPoint[];
  names: readonly string[];
  label: string;
  /** Cara membaca angka, untuk pembaca layar. */
  hint: string;
  locale: Locale;
}) {
  const [active, setActive] = useState<number | null>(null);
  // Digambar selebar wadahnya supaya ukuran teks sama di HP dan desktop.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e && e.contentRect.width > 0) setW(Math.round(e.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const max = niceMax(Math.max(1, ...points.flatMap((p) => p.values)));
  const ticks = max >= 2 ? [0, max / 2, max] : [0, max];
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const x = (i: number) =>
    PAD.l + (points.length > 1 ? (i * plotW) / (points.length - 1) : plotW / 2);
  const y = (v: number) => PAD.t + plotH - (v / max) * plotH;
  const last = points.length - 1;
  const point = active === null ? undefined : points[active];

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((at - PAD.l) / plotW) * last);
    setActive(Math.min(last, Math.max(0, i)));
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const move = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!move) return;
    e.preventDefault();
    setActive((i) => Math.min(last, Math.max(0, (i ?? (move > 0 ? -1 : last + 1)) + move)));
  };

  return (
    <div>
      {names.length > 1 ? (
        <ul className="mb-3 flex flex-wrap gap-4 text-[12px] text-fog">
          {names.map((name, s) => (
            <li key={name} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cx(
                  "w-4 border-t-2",
                  s === 0 ? "border-volt" : "border-dashed border-fog",
                )}
              />
              {name}
            </li>
          ))}
        </ul>
      ) : null}
      <div ref={box} className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`${label}. ${hint}`}
          tabIndex={0}
          className="block h-[220px] w-full touch-pan-y"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKey}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line
                x1={PAD.l}
                x2={W - PAD.r}
                y1={y(v)}
                y2={y(v)}
                className="stroke-steel"
                strokeWidth="1"
              />
              <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" className="fill-fog text-[11px]">
                {formatInteger(v, locale)}
              </text>
            </g>
          ))}
          {names
            .map((_, s) => s)
            .reverse()
            .map((s) => (
              <polyline
                key={s}
                points={points.map((p, i) => `${x(i)},${y(p.values[s] ?? 0)}`).join(" ")}
                fill="none"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeDasharray={s === 0 ? undefined : "4 4"}
                className={LINE[s]}
              />
            ))}
          {active !== null && point ? (
            <g>
              <line
                x1={x(active)}
                x2={x(active)}
                y1={PAD.t}
                y2={PAD.t + plotH}
                className="stroke-fog"
                strokeWidth="1"
              />
              {point.values.map((v, s) => (
                <circle
                  key={s}
                  cx={x(active)}
                  cy={y(v)}
                  r="4"
                  strokeWidth="2"
                  className={cx("stroke-carbon", DOT[s])}
                />
              ))}
            </g>
          ) : null}
          {[...new Set([0, Math.floor(last / 2), last])].map((i) => (
            <text
              key={i}
              x={x(i)}
              y={H - 6}
              textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"}
              className="fill-fog text-[11px]"
            >
              {points[i]?.label}
            </text>
          ))}
        </svg>
        <div
          aria-live="polite"
          className={cx(
            "pointer-events-none absolute top-0 border border-steel bg-graphite px-3 py-2 text-[12px]",
            !point && "sr-only",
          )}
          style={
            active === null
              ? undefined
              : active > last / 2
                ? { right: `${((W - x(active) + 10) / W) * 100}%` }
                : { left: `${((x(active) + 10) / W) * 100}%` }
          }
        >
          {point ? (
            <>
              <p className="text-fog">{point.label}</p>
              {names.map((name, s) => (
                <p key={name} className="whitespace-nowrap text-bone">
                  <b className="num font-semibold">{point.texts[s]}</b> {name}
                </p>
              ))}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
