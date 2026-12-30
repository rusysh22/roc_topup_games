"use client";

import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { splitDuration } from "@/lib/format";
import { useNowSeconds } from "@/lib/hooks";

/**
 * Countdown — 07 §7, H3/P4: digit `HH : MM : SS` dalam sel terpisah; sel yang berubah
 * slide ke atas 6px + fade (digit-up). < `hotAt` detik → peach (default 5 menit).
 * Sel digit lebar tetap (D-013). Sebelum hidrasi tampil "--" (lebar sama, tanpa geser).
 */
export type Deadline =
  | { at: string }
  /** Tengah malam berikutnya di zona bisnis Asia/Jakarta (UTC+7, tanpa DST). */
  | { endOfDay: "Asia/Jakarta" };

const JAKARTA_OFFSET_S = 7 * 3600;
const DAY_S = 86400;

export function deadlineSeconds(deadline: Deadline, nowS: number): number {
  if ("at" in deadline) return Math.floor(new Date(deadline.at).getTime() / 1000);
  const local = nowS + JAKARTA_OFFSET_S;
  return (Math.floor(local / DAY_S) + 1) * DAY_S - JAKARTA_OFFSET_S;
}

type CountdownProps = {
  deadline: Deadline;
  locale: Locale;
  /** Label aksesibel, mis. "Flash sale berakhir dalam". */
  label: string;
  hotAt?: number;
  /** `sm` = setinggi label/teks 13px di sebelahnya (promo, D-062). */
  size?: "sm" | "md" | "lg";
  className?: string;
};

export function Countdown({
  deadline,
  locale,
  label,
  hotAt = 300,
  size = "md",
  className,
}: CountdownProps) {
  const t = createTranslator(locale);
  const now = useNowSeconds();
  const remaining = now === null ? null : Math.max(0, deadlineSeconds(deadline, now) - now);
  const parts = remaining === null ? (["--", "--", "--"] as const) : splitDuration(remaining);
  const hot = remaining !== null && remaining < hotAt;
  const spoken =
    remaining === null
      ? label
      : `${label} ${Number(parts[0])} ${t("countdown.hours")} ${Number(parts[1])} ${t("countdown.minutes")} ${Number(parts[2])} ${t("countdown.seconds")}`;

  return (
    <div
      role="timer"
      aria-label={spoken}
      className={cx(
        "flex items-center font-bold",
        size === "sm"
          ? "gap-0.5 text-[13px] leading-4"
          : size === "lg"
            ? "gap-1 text-[26px] leading-8"
            : "gap-1 text-[20px] leading-7",
        hot ? "text-peach" : "text-bone",
        className,
      )}
    >
      {parts.map((part, index) => (
        <span key={index} className="contents">
          {index > 0 ? (
            <span aria-hidden="true" className="text-fog">
              :
            </span>
          ) : null}
          <span
            aria-hidden="true"
            className={cx(
              "inline-flex justify-center overflow-hidden bg-graphite",
              size === "sm"
                ? "min-w-6 py-0.5"
                : size === "lg"
                  ? "min-w-[46px] py-1"
                  : "min-w-[38px] py-1",
            )}
          >
            {/* key = nilai → sel di-mount ulang saat berubah sehingga digit-up diputar ulang. */}
            <span key={part} className="animate-[digit-up_180ms_var(--ease-out)]">
              {[...part].map((char, i) => (
                <span key={i} className="digit-cell">
                  {char}
                </span>
              ))}
            </span>
          </span>
        </span>
      ))}
    </div>
  );
}
