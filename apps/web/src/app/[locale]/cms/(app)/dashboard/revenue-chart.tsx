import { formatMoney } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import type { DashboardSeriesPoint } from "@/server/cms/dashboard";

/**
 * Grafik garis omzet 30 hari (09 §7): garis volt = periode berjalan, garis abu = 30 hari lalu.
 * Tanpa chart dekoratif / 3D / pie; memakai SVG murni dengan token desain sistem.
 */
export function RevenueLineChart({
  series,
  locale,
  ariaLabel,
  currentLabel,
  previousLabel,
}: {
  series: readonly DashboardSeriesPoint[];
  locale: Locale;
  ariaLabel: string;
  currentLabel: string;
  previousLabel: string;
}) {
  const W = 760;
  const H = 220;
  const PAD_L = 12;
  const PAD_R = 12;
  const PAD_T = 16;
  const PAD_B = 26;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const maxVal = Math.max(1, ...series.map((p) => p.current), ...series.map((p) => p.previous));
  const stepX = series.length > 1 ? plotW / (series.length - 1) : plotW;

  const toCoords = (vals: number[]) =>
    vals.map((v, i) => {
      const x = PAD_L + i * stepX;
      const y = PAD_T + plotH - (v / maxVal) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

  const currPts = toCoords(series.map((p) => p.current));
  const prevPts = toCoords(series.map((p) => p.previous));
  const currPath = currPts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt}`).join(" ");
  const prevPath = prevPts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt}`).join(" ");

  const midLabel = series[Math.floor(series.length / 2)]?.shortLabel ?? "";
  const firstLabel = series[0]?.shortLabel ?? "";
  const lastLabel = series[series.length - 1]?.shortLabel ?? "";

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-[12px] text-fog">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-bone">
            <span className="inline-block h-0.5 w-4 bg-volt" aria-hidden="true" />
            {currentLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 text-fog">
            <span
              className="inline-block h-0.5 w-4 border-t border-dashed border-fog"
              aria-hidden="true"
            />
            {previousLabel}
          </span>
        </div>
        <span className="num text-fog">Max: {formatMoney(BigInt(Math.round(maxVal)), locale)}</span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={ariaLabel}
        className="block h-auto w-full"
      >
        {[0, 0.5, 1].map((frac) => {
          const y = PAD_T + plotH * frac;
          return (
            <line
              key={frac}
              x1={PAD_L}
              y1={y}
              x2={W - PAD_R}
              y2={y}
              className="stroke-steel"
              strokeWidth="1"
            />
          );
        })}

        <path
          d={prevPath}
          fill="none"
          className="stroke-fog"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <path d={currPath} fill="none" className="stroke-volt" strokeWidth="2.2" />

        {series.map((p, i) => {
          if (p.current === 0) return null;
          const x = PAD_L + i * stepX;
          const y = PAD_T + plotH - (p.current / maxVal) * plotH;
          return <circle key={p.date} cx={x} cy={y} r="3" className="fill-volt" />;
        })}

        <text x={PAD_L} y={H - 4} className="fill-fog text-[11px]">
          {firstLabel}
        </text>
        <text x={W / 2} y={H - 4} textAnchor="middle" className="fill-fog text-[11px]">
          {midLabel}
        </text>
        <text x={W - PAD_R} y={H - 4} textAnchor="end" className="fill-fog text-[11px]">
          {lastLabel}
        </text>
      </svg>
    </div>
  );
}
