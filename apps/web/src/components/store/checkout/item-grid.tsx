"use client";

import { Check, Flame, Zap } from "lucide-react";

import { PriceChip } from "@/components/ui/meta";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { createTranslator, type Locale } from "@/i18n";
import { iconTheme } from "@/lib/item-icons";
import { cx } from "@/lib/cx";
import { discountPercent, formatInteger, formatMoney } from "@/lib/format";
import type { CheckoutGroup, CheckoutItem } from "@/server/catalog/product";

import { contentLocale } from "@/i18n/config";

import { ItemIcon } from "../item-icon";

/**
 * Langkah 2 — pilih nominal (02 CHK-06/07/10), mockup `.subtabs` + `.items`. Kartu chamfer:
 * hover bingkai fog + ikon naik (C6), pilih bingkai tebal + latar ungu + centang besar (C7, D-070).
 * Grid mengikuti lebar panel: 2 kolom, 3 mulai 480px, 4 mulai 640px. Tombol `aria-pressed`: satu nominal terpilih.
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
  const labelRow = group.items.some((i) => i.flashSale || i.bestSeller || i.tag);
  const discountRow = group.items.some((i) => i.compareAtPrice && i.compareAtPrice > i.price);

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
      <div id="items-panel" className="@container">
        <div
          key={group.id}
          role="group"
          aria-label={t("checkout.steps.item")}
          className="grid grid-cols-2 gap-2.5 @[480px]:grid-cols-3 @[640px]:grid-cols-4"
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
              labelRow={labelRow}
              discountRow={discountRow}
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
  labelRow,
  discountRow,
  index = 0,
}: {
  /** Ada kartu berlabel di kategori ini → semua kartu menyisakan ruang di atas, supaya tetap sejajar. */
  labelRow: boolean;
  /** Ada kartu berdiskon di kategori ini → semua kartu menyisakan baris harga coret. */
  discountRow: boolean;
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
  const words: RibbonWord[] = [
    ...(item.flashSale ? [{ text: flashLabel, className: "bg-peach text-void" }] : []),
    ...(item.bestSeller ? [{ text: bestLabel, className: "bg-volt text-volt-ink" }] : []),
    ...(item.tag
      ? [
          {
            text: item.tag[contentLocale(locale)],
            className: "bg-volt-tint text-volt ring-1 ring-volt/60 ring-inset",
          },
        ]
      : []),
  ];
  // Cahaya bingkai mengikuti warna tag: flash merah, terlaris/tag CMS ungu, keduanya = dua warna.
  const beam = item.flashSale ? "var(--peach)" : words.length > 0 ? "var(--volt)" : null;
  const beam2 = item.flashSale && words.length > 1 ? "var(--volt)" : beam;
  return (
    // D-060: semua label (promo/flash, terlaris, tag CMS) jadi SATU pita di pojok kiri atas; bila
    // lebih dari satu, katanya bergantian (`LabelRibbon`). Pita bonus emas dihapus.
    // Pita duduk di garis atas bingkai: separuh di luar, separuh di dalam kartu.
    <div
      className={cx("item-wrap card-in @container relative", labelRow && "pt-[9px]")}
      style={{ "--i": index } as CSSProperties}
    >
      {words.length > 0 ? (
        <LabelRibbon
          words={words}
          icon={item.flashSale ? "flash" : item.bestSeller ? "best" : null}
        />
      ) : null}
      <button
        type="button"
        aria-pressed={selected}
        data-sku={item.code}
        onClick={onSelect}
        className={cx(
          "cf item-frame is-pickable relative block h-full w-full text-left",
          selected && "is-selected",
          beam && "has-beam",
        )}
        style={beam ? ({ "--beam": beam, "--beam-2": beam2 } as CSSProperties) : undefined}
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
        <span className="in relative flex flex-col">
          {words.map((w) => (
            <span key={w.text} className="sr-only">
              {w.text}{" "}
            </span>
          ))}
          <span
            className={cx(
              "item-art grid h-24 place-items-center max-[600px]:h-[86px]",
              labelRow && "pt-1.5",
            )}
          >
            <ItemIcon
              spec={item.icon}
              qty={qty}
              size={item.icon.imageUrl || iconTheme(item.icon) ? 104 : 56}
            />
          </span>
          <span className="item-body flex flex-1 flex-col gap-0.5">
            {/* Item tanpa jumlah (Weekly Pass dsb.) menampilkan nama, jadi ukurannya ukuran teks. */}
            {qty > 1 ? (
              <span className="num text-[20px] leading-6 font-bold tracking-[-0.01em] max-[600px]:text-[18px]">
                {formatInteger(qty, locale)}
              </span>
            ) : (
              <span className="line-clamp-2 min-w-0 text-[14px] leading-[18px] font-semibold [overflow-wrap:anywhere]">
                {item.name[contentLocale(locale)]}
              </span>
            )}
            {qty > 1 ? (
              <span className="text-[12px] leading-4 text-fog">
                {item.name[contentLocale(locale)]}
              </span>
            ) : null}
            {/* Harga selalu di baris yang sama di semua kartu: persen di kanannya, harga coret di
              bawahnya. Kartu tanpa diskon menyisakan baris coret kosong (`discountRow`). Kartu
              sangat sempit: persen pindah ke kanan harga coret, baris harga tidak bergeser. */}
            <span className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1.5 pt-2.5">
              <span
                className={cx(
                  "num leading-5 font-semibold whitespace-nowrap @max-[165px]:col-span-2",
                  hasDiscount && "text-peach",
                )}
                data-testid="item-price"
              >
                {formatMoney(item.price, locale)}
              </span>
              {pct > 0 ? (
                <span className="num col-start-2 row-start-1 bg-peach px-1 text-[11px] leading-4 font-semibold text-void @max-[165px]:row-start-2 @max-[165px]:mr-1">
                  −{pct}%
                </span>
              ) : null}
              {discountRow ? (
                <span className="num col-start-1 row-start-2 h-4 text-[12px] leading-4 whitespace-nowrap text-fog line-through">
                  {hasDiscount && item.compareAtPrice
                    ? formatMoney(item.compareAtPrice, locale)
                    : null}
                </span>
              ) : null}
            </span>
          </span>
          {/* Di sudut kanan atas gambar: tidak pernah menutup harga atau persen diskon. */}
          <span
            aria-hidden="true"
            data-testid="item-check"
            className={cx(
              "absolute top-3 right-2.5 grid size-7 place-items-center bg-volt text-volt-ink transition-transform duration-[220ms] ease-[var(--ease-snap)]",
              selected ? "scale-100" : "scale-0",
            )}
          >
            <Check size={18} strokeWidth={3.25} />
          </span>
        </span>
      </button>
    </div>
  );
}

type RibbonWord = { text: string; className: string };

const RIBBON_MS = 2600;
/** Teks berjalan: diam sebentar supaya awal kata terbaca, lalu bergeser satu putaran. */
const RUN_HOLD_MS = 1000;
const RUN_PX_PER_SEC = 36;
const RUN_GAP_PX = 24;
/** Jarak pita dari kedua tepi kartu (kiri 10px, kanan menyisakan sudut chamfer). */
const RIBBON_EDGE_PX = 24;

const runMs = (width: number) =>
  RUN_HOLD_MS + Math.round(((width + RUN_GAP_PX) / RUN_PX_PER_SEC) * 1000);

/** Isi teks berjalan: teks + salinannya, bergeser tepat satu teks + jarak → sambungan mulus. */
function RunTrack({ text, width }: { text: string; width: number }) {
  return (
    <span
      data-running
      className="tag-run"
      style={
        {
          "--run-shift": `-${width + RUN_GAP_PX}px`,
          "--run-gap": `${RUN_GAP_PX}px`,
          "--run-ms": `${runMs(width) - RUN_HOLD_MS}ms`,
          "--run-hold": `${RUN_HOLD_MS}ms`,
        } as CSSProperties
      }
    >
      <span>{text}</span>
      <span className="tag-run-copy">{text}</span>
    </span>
  );
}

/**
 * Pita label kartu (feedback R12). Satu blok utuh tanpa sambungan: warna pita berubah
 * halus mengikuti kata aktif, lebar memanjang/memendek mengikuti kata, dan kata berganti tiap
 * 2,6 dtk dengan geser + pudar yang arahnya BERGANTIAN (masuk dari kanan, lalu dari kiri, dst).
 * Ikon tetap diam. Satu kata = pita diam. Reduced motion = kata pertama saja.
 * Pita tidak pernah lebih lebar dari kartu: kata yang tidak muat (mis. tag CMS panjang) menjadi
 * teks berjalan, dan kata berikutnya menunggu sampai satu putaran selesai.
 * Dekoratif (aria-hidden); labelnya sudah ada sebagai teks sr-only di kartu.
 */
function LabelRibbon({ words, icon }: { words: RibbonWord[]; icon: "flash" | "best" | null }) {
  const [step, setStep] = useState(0);
  const root = useRef<HTMLSpanElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const cell = useRef<HTMLSpanElement>(null);
  const sizers = useRef<(HTMLSpanElement | null)[]>([]);
  /** Lebar kata aktif bila tidak muat (→ teks berjalan); 0 = muat. */
  const [run, setRun] = useState(0);
  const n = words.length;
  const index = step % n;
  const text = words[index]!.text;
  // Lebar sel kata = lebar kata aktif (diukur dari salinan tak terlihat) → transisi lebar halus,
  // dibatasi ruang kartu. Diukur ulang saat kartu berubah ukuran atau font selesai dimuat.
  useEffect(() => {
    const card = root.current?.parentElement;
    const sizer = sizers.current[index];
    if (!card || !sizer) return;
    const measure = () => {
      const w = sizer.offsetWidth;
      if (!w || !cell.current || !badge.current) return;
      const chrome = badge.current.offsetWidth - cell.current.offsetWidth;
      const room = card.clientWidth - RIBBON_EDGE_PX - chrome;
      cell.current.style.width = `${Math.min(w, room)}px`;
      setRun(w > room + 1 ? w : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    observer.observe(sizer);
    return () => observer.disconnect();
  }, [index, text]);
  useEffect(() => {
    if (n < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(
      () => setStep((v) => v + 1),
      run > 0 ? Math.max(RIBBON_MS, runMs(run)) : RIBBON_MS,
    );
    return () => window.clearTimeout(timer);
  }, [n, step, run]);
  const cur = words[index]!;
  const prev = step > 0 ? words[(step - 1) % n]! : null;
  const dir = step % 2 === 1 ? "l" : "r";
  return (
    <span
      ref={root}
      className="pointer-events-none absolute top-0 left-2.5 z-20 flex max-w-[calc(100%-24px)]"
    >
      <span
        ref={badge}
        aria-hidden="true"
        data-testid="item-ribbon"
        className={cx(
          "t-micro tag-shine relative flex h-[18px] min-w-0 items-center pr-1.5 pl-2 transition-[background-color,color,box-shadow] duration-500 ease-out",
          cur.className,
        )}
      >
        {/* Salinan tak terlihat untuk mengukur lebar tiap kata. */}
        <span className="pointer-events-none invisible absolute left-0 flex">
          {words.map((w, i) => (
            <span
              key={`size-${w.text}`}
              ref={(el) => {
                sizers.current[i] = el;
              }}
              className="whitespace-nowrap"
            >
              {w.text}
            </span>
          ))}
        </span>
        <span
          ref={cell}
          className="relative inline-grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-hidden whitespace-nowrap transition-[width] duration-500 ease-out"
        >
          {prev ? (
            <span
              key={`out-${step}`}
              className={cx("col-start-1 row-start-1", `ribbon-out-${dir}`)}
            >
              {prev.text}
            </span>
          ) : null}
          <span
            key={`in-${step}`}
            className={cx("col-start-1 row-start-1 min-w-0", step > 0 && `ribbon-in-${dir}`)}
          >
            {run > 0 ? <RunTrack text={cur.text} width={run} /> : cur.text}
          </span>
        </span>
        {icon ? (
          <span className="ml-1.5 inline-flex shrink-0">
            {icon === "flash" ? (
              <Zap size={11} strokeWidth={2.5} />
            ) : (
              <Flame size={11} strokeWidth={2.5} />
            )}
          </span>
        ) : null}
      </span>
    </span>
  );
}
