"use client";

import { Check, Flame, Zap } from "lucide-react";

import { PriceChip } from "@/components/ui/meta";
import type { CSSProperties } from "react";

import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";
import { discountPercent, formatInteger, formatMoney } from "@/lib/format";
import type { CheckoutGroup, CheckoutItem } from "@/server/catalog/product";

import { contentLocale } from "@/i18n/config";

import { ItemIcon } from "../item-icon";

/**
 * Langkah 2 — pilih nominal (02 CHK-06/07/10), mockup `.subtabs` + `.items`. Kartu chamfer:
 * hover bingkai fog + ikon naik (C6), pilih bingkai volt + latar volt-tint + centang (C7).
 * Grid 3 kolom, 2 kolom ≤600px. Tombol `aria-pressed`: satu nominal terpilih.
 * Feedback klien Maple: alur = pilih game → pilih KATEGORI (ubin besar berlatar solid, berisi
 * jumlah nominal & harga mulai) → pilih nominal. Memilih kategori memicu pop up kategori (D-041).
 * Belum ada: harga coret (Batch 08), poin (Batch 07), qty (belum ada di model SKU).
 */
export function ItemGrid({
  groups,
  groupId,
  selectedId,
  locale,
  onGroupChange,
  onSelect,
}: {
  groups: CheckoutGroup[];
  groupId: string;
  selectedId: string | null;
  locale: Locale;
  onGroupChange: (id: string) => void;
  onSelect: (item: CheckoutItem) => void;
}) {
  const t = createTranslator(locale);
  const group = groups.find((g) => g.id === groupId) ?? groups[0];
  if (!group) return <p className="text-[14px] text-fog">{t("checkout.item.empty")}</p>;

  return (
    <div>
      {groups.length > 1 ? (
        <div className="mb-5">
          <p className="mb-2 text-[13px] font-semibold text-fog" id="items-groups-label">
            {t("checkout.item.chooseCategory")}
          </p>
          <div
            role="group"
            aria-labelledby="items-groups-label"
            className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2"
          >
            {groups.map((g) => {
              const active = g.id === group.id;
              const from = g.items.reduce<bigint | null>(
                (min, i) => (min === null || i.price < min ? i.price : min),
                null,
              );
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={active}
                  data-group={g.id}
                  onClick={() => onGroupChange(g.id)}
                  className={cx(
                    "chamfer-btn flex min-h-16 flex-col items-start justify-center gap-0.5 border px-3.5 py-2.5 text-left transition-colors duration-[140ms]",
                    active
                      ? "border-volt bg-volt text-volt-ink"
                      : "border-steel bg-graphite hover:border-fog",
                  )}
                >
                  <span className="text-[15px] leading-5 font-semibold">
                    {g.name[contentLocale(locale)]}
                  </span>
                  {/* Feedback R11: tanpa jumlah item — langsung "mulai Rp …" di bawah nama. */}
                  {from !== null ? (
                    <PriceChip
                      size="xs"
                      tone={active ? "neutral" : "success"}
                      className={cx(
                        "mt-1",
                        active && "border-volt-ink/30 bg-volt-ink/10 text-volt-ink",
                      )}
                    >
                      {t("checkout.item.groupFrom", { from: formatMoney(from, locale) })}
                    </PriceChip>
                  ) : null}
                </button>
              );
            })}
          </div>
          <p className="mt-4 mb-2 text-[13px] font-semibold text-fog">
            {t("checkout.item.chooseItem")}
          </p>
        </div>
      ) : null}
      <div id="items-panel">
        <div
          key={group.id}
          role="group"
          aria-label={t("checkout.steps.item")}
          className="grid grid-cols-3 gap-x-2.5 gap-y-3.5 max-[600px]:grid-cols-2"
        >
          {group.items.map((item, i) => (
            <ItemCard
              key={item.id}
              index={i}
              item={item}
              selected={item.id === selectedId}
              locale={locale}
              onSelect={() => onSelect(item)}
              bestLabel={t("checkout.item.bestSeller")}
              flashLabel={t("checkout.item.flash")}
              bonusRibbon={
                item.bonusQty > 0
                  ? t("checkout.item.bonusRibbon", { bonus: formatInteger(item.bonusQty, locale) })
                  : null
              }
              bonusCount={item.bonusQty > 0 ? `+${formatInteger(item.bonusQty, locale)}` : null}
              bonusWord={t("checkout.item.bonusWord")}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ItemCard({
  item,
  selected,
  locale,
  onSelect,
  bestLabel,
  flashLabel,
  bonusRibbon = null,
  bonusCount = null,
  bonusWord = "",
  index = 0,
}: {
  bonusRibbon?: string | null;
  /** Untuk pita ringkas kartu sempit: angka tetap ("+8"), kata bergantian dengan status. */
  bonusCount?: string | null;
  bonusWord?: string;
  index?: number;
  item: CheckoutItem;
  selected: boolean;
  locale: Locale;
  onSelect: () => void;
  bestLabel: string;
  flashLabel: string;
}) {
  const qty = item.baseQty + item.bonusQty;
  const hasDiscount = Boolean(item.compareAtPrice && item.compareAtPrice > item.price);
  const pct = hasDiscount ? discountPercent(item.price, item.compareAtPrice!) : 0;
  const status = item.flashSale ? flashLabel : item.bestSeller ? bestLabel : null;
  return (
    // Feedback R11: tag status (Terlaris / Flash / tag CMS) jadi tab di tepi atas, DI LUAR kartu,
    // sehingga tidak pernah bertabrakan dengan pita bonus di pojok kiri dalam kartu.
    // R12 rev 2: kartu sempit (< 200px, container query — HP) → status menyatu dengan pita bonus
    // di pojok kiri: [+8 BONUS][api]. Tanpa pita bonus, status tampil lengkap di sana.
    <div className="card-in @container relative pt-2" style={{ "--i": index } as CSSProperties}>
      {item.tag || status ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-2 z-20 flex gap-1"
        >
          {item.tag ? (
            <span
              data-testid="item-tag"
              className="t-micro tag-shine flex h-[18px] items-center border border-gold/60 bg-carbon px-1.5 text-gold"
            >
              {item.tag[contentLocale(locale)]}
            </span>
          ) : null}
          {status ? (
            <span
              data-testid="item-status"
              className={cx(
                "t-micro tag-shine hidden h-[18px] items-center gap-1 px-1.5 @[200px]:inline-flex",
                item.flashSale ? "bg-peach text-void" : "bg-volt text-volt-ink",
              )}
            >
              {item.flashSale ? (
                <Zap size={11} strokeWidth={2.5} />
              ) : (
                <Flame size={11} strokeWidth={2.5} />
              )}
              {status}
            </span>
          ) : null}
        </span>
      ) : null}
      <button
        type="button"
        aria-pressed={selected}
        data-sku={item.code}
        onClick={onSelect}
        className={cx(
          "cf is-pickable relative block h-full w-full text-left",
          selected && "is-selected",
          item.bonusQty > 0 && "has-bonus",
        )}
      >
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible"
        >
          <rect
            width="100%"
            height="100%"
            pathLength={1}
            fill="none"
            stroke="var(--volt)"
            strokeWidth={2}
            strokeDasharray={1}
            className="transition-[stroke-dashoffset] duration-[220ms] ease-[var(--ease-snap)]"
            style={{ strokeDashoffset: selected ? 0 : 1 }}
          />
        </svg>
        <span className="in relative flex min-h-32 flex-col gap-0.5 p-3.5">
          {/* Desktop: label melayang kanan atas (mockup). ≤600px kartu sempit → baris sendiri. */}
          {/* Feedback klien Maple: label Promo / Terlaris / tag kustom CMS (D-046); "Otomatis" dihapus. */}
          {/* Baris tag selalu ada (kosong = placeholder) agar tinggi kartu seragam. */}
          {bonusRibbon || status ? (
            <span className="absolute top-0 left-0 z-[1] flex">
              {bonusRibbon ? (
                <span
                  data-testid="item-bonus"
                  className={cx(
                    "t-micro tag-shine block bg-gold px-2 py-[3px] text-gold-ink",
                    status && bonusCount && "hidden @[200px]:block",
                  )}
                >
                  {bonusRibbon}
                </span>
              ) : null}
              {/* Kartu sempit + bonus + status (R12): "+8" & ikon diam, kata di tengah bergantian
                  "BONUS" ↔ "BEST SELLER" dengan geser kiri/kanan. Pembaca layar: teks sr-only. */}
              {status && bonusRibbon && bonusCount ? (
                <span aria-hidden="true" className="t-micro flex @[200px]:hidden">
                  <span className="bg-gold py-[3px] pr-1 pl-2 text-gold-ink">{bonusCount}</span>
                  <span className="ribbon-swap grid overflow-hidden">
                    <span className="ribbon-word-a col-start-1 row-start-1 bg-gold py-[3px] pr-2 text-gold-ink">
                      {bonusWord}
                    </span>
                    <span
                      className={cx(
                        "ribbon-word-b col-start-1 row-start-1 py-[3px] pr-1 pl-1.5",
                        item.flashSale ? "bg-peach text-void" : "bg-volt text-volt-ink",
                      )}
                    >
                      {status}
                    </span>
                  </span>
                </span>
              ) : null}
              {status ? (
                <span
                  aria-hidden="true"
                  data-testid="item-status-compact"
                  className={cx(
                    "t-micro tag-shine inline-flex items-center gap-1 px-1.5 py-[3px] @[200px]:hidden",
                    item.flashSale ? "bg-peach text-void" : "bg-volt text-volt-ink",
                  )}
                >
                  {item.flashSale ? (
                    <Zap size={11} strokeWidth={2.5} />
                  ) : (
                    <Flame size={11} strokeWidth={2.5} />
                  )}
                  {bonusRibbon ? null : status}
                </span>
              ) : null}
            </span>
          ) : null}
          {/* Ruang pita bonus + tab status agar tinggi kartu seragam; label untuk pembaca layar. */}
          <span className="mb-1 block h-[18px]">
            {item.tag ? <span className="sr-only">{item.tag[contentLocale(locale)]}</span> : null}
            {status ? <span className="sr-only">{status}</span> : null}
          </span>
          <span className="flex items-center gap-2.5">
            <ItemIcon spec={item.icon} many={qty > 300} />
            <span className="num text-[22px] leading-7 font-bold tracking-[-0.01em] max-[600px]:text-[18px] max-[600px]:leading-6">
              {qty > 1 ? formatInteger(qty, locale) : item.name[contentLocale(locale)]}
            </span>
          </span>
          <span className="text-[12px] leading-4 text-fog">
            {qty > 1 ? item.name[contentLocale(locale)] : " "}
          </span>
          <span className="mt-auto flex flex-wrap items-baseline gap-1.5 pt-2.5">
            <span className={cx("num font-semibold", hasDiscount && "text-peach")}>
              {formatMoney(item.price, locale)}
            </span>
            {hasDiscount && item.compareAtPrice ? (
              <>
                <span className="num text-[12px] text-fog line-through">
                  {formatMoney(item.compareAtPrice, locale)}
                </span>
                {pct > 0 ? (
                  <span className="num border border-steel px-1 text-[11px] font-semibold text-peach">
                    −{pct}%
                  </span>
                ) : null}
              </>
            ) : null}
          </span>
          <span
            aria-hidden="true"
            className={cx(
              "absolute right-3.5 bottom-3.5 grid size-5 place-items-center bg-volt text-volt-ink transition-transform duration-[220ms] ease-[var(--ease-snap)]",
              selected ? "scale-100" : "scale-0",
            )}
          >
            <Check size={14} strokeWidth={2.5} />
          </span>
        </span>
      </button>
    </div>
  );
}
