"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useSyncExternalStore } from "react";

import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { PickerMenu } from "@/components/ui/picker-menu";
import { cx } from "@/lib/cx";
import { THEME_COOKIE, applyTheme, parseTheme, type ThemePref } from "@/lib/theme";

const OPTIONS: readonly {
  value: ThemePref;
  icon: LucideIcon;
  key: "common.themeSystem" | "common.themeLight" | "common.themeDark";
}[] = [
  { value: "system", icon: Monitor, key: "common.themeSystem" },
  { value: "light", icon: Sun, key: "common.themeLight" },
  { value: "dark", icon: Moon, key: "common.themeDark" },
];

function readCookie(): ThemePref {
  const match = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`));
  return parseTheme(match?.[1]);
}

// Store kecil agar semua pemilih tema (header desktop + laci mobile) selalu sinkron.
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function choose(pref: ThemePref) {
  applyTheme(pref);
  listeners.forEach((l) => l());
}

/**
 * Pemilih tema Sistem | Terang | Gelap (D-039) — gaya sama dengan pemilih bahasa (border steel,
 * aktif = latar graphite). `labels` menampilkan teks di samping ikon (menu mobile).
 */
export function ThemeSwitcher({ locale, labels = false }: { locale: Locale; labels?: boolean }) {
  const t = createTranslator(locale);
  const pref = useSyncExternalStore(subscribe, readCookie, () => "system" as ThemePref);

  return (
    <div
      role="group"
      aria-label={t("common.theme")}
      className={cx("flex border border-steel", labels && "w-full")}
    >
      {OPTIONS.map(({ value, icon: Icon, key }) => {
        const active = value === pref;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            aria-label={t(key)}
            title={t(key)}
            onClick={() => choose(value)}
            className={cx(
              "flex min-h-8 items-center justify-center gap-1.5 px-2 text-[13px] transition-colors duration-[140ms]",
              labels && "min-h-10 flex-1",
              active ? "bg-graphite text-bone" : "text-fog hover:text-bone",
            )}
          >
            <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
            {labels ? <span>{t(key)}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Header desktop (feedback klien Maple): satu tombol berisi ikon tema aktif → dropdown/hover. */
export function ThemeMenu({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const pref = useSyncExternalStore(subscribe, readCookie, () => "system" as ThemePref);
  return (
    <PickerMenu
      label={t("common.theme")}
      value={pref}
      testId="theme-menu"
      onChange={choose}
      options={OPTIONS.map(({ value, icon: Icon, key }) => ({
        value,
        label: t(key),
        short: <Icon size={16} strokeWidth={1.75} aria-hidden="true" />,
        icon: <Icon size={16} strokeWidth={1.75} aria-hidden="true" />,
      }))}
    />
  );
}
