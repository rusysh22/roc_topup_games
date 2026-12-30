import barrel from "@/assets/items/barrel.webp";
import briefcase from "@/assets/items/briefcase.webp";
import few from "@/assets/items/few.webp";
import pass from "@/assets/items/pass.webp";
import pile from "@/assets/items/pile.webp";
import pouch from "@/assets/items/pouch.webp";
import safe from "@/assets/items/safe.webp";
import truck from "@/assets/items/truck.webp";
import vault from "@/assets/items/vault.webp";
import { cx } from "@/lib/cx";
import { itemArtFor, type ItemArt } from "@/lib/item-art";
import { ICON_PRESETS, isIconPreset, type IconPreset, type ItemIconSpec } from "@/lib/item-icons";

/**
 * Ikon nominal di kartu katalog & detail order (D-046). Admin memilih preset per kategori
 * (SkuGroup) atau mengunggah PNG; tanpa pilihan = gambar diamond
 * bertingkat menurut jumlah (`itemArtFor`), atau berlian kecil `.gem` bila jumlah tidak diketahui.
 * Warna dari token (`--bone`, `--gold`, `--volt`, …) agar ikut tema terang/gelap.
 */
export { ICON_PRESETS, isIconPreset, type IconPreset, type ItemIconSpec };

/** Render 3D buatan sendiri, latar transparan (D-061). */
const ART: Record<ItemArt, { src: string }> = {
  pass,
  few,
  pile,
  pouch,
  briefcase,
  safe,
  barrel,
  truck,
  vault,
};

const PATHS: Record<Exclude<IconPreset, "diamond">, React.ReactNode> = {
  coin: (
    <>
      <circle cx="12" cy="12" r="9" fill="var(--gold)" />
      <circle cx="12" cy="12" r="6" fill="none" stroke="var(--gold-ink)" strokeOpacity=".35" />
      <path
        d="M10 8.5h3a2 2 0 010 4h-3m0-4v7m0-3h3.5"
        stroke="var(--gold-ink)"
        strokeWidth="1.6"
        fill="none"
      />
    </>
  ),
  crystal: (
    <>
      <path d="M12 2l6 6-6 14-6-14z" fill="var(--volt)" />
      <path d="M6 8h12M12 2v20" stroke="var(--volt-ink)" strokeOpacity=".35" />
    </>
  ),
  star: (
    <path
      d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"
      fill="var(--gold)"
    />
  ),
  ticket: (
    <>
      <path d="M3 7h18v3a2 2 0 000 4v3H3v-3a2 2 0 000-4z" fill="var(--peach)" />
      <path d="M14 7v10" stroke="var(--void)" strokeDasharray="2 2" />
    </>
  ),
  crown: (
    <>
      <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="var(--gold)" />
      <path d="M5 19h14" stroke="var(--gold-ink)" strokeOpacity=".4" strokeWidth="1.5" />
    </>
  ),
  bolt: <path d="M13.5 2L5 13.5h6L9.5 22 19 9.5h-6z" fill="var(--volt)" />,
  gift: (
    <>
      <path d="M4 10h16v11H4z" fill="var(--peach)" />
      <path d="M3 7h18v3H3z" fill="var(--peach)" />
      <path
        d="M12 7v14M12 7c-2-4-6-3-5 0m5 0c2-4 6-3 5 0"
        stroke="var(--bone)"
        strokeWidth="1.5"
        fill="none"
      />
    </>
  ),
};

export function ItemIcon({
  spec,
  qty,
  size = 26,
  className,
}: {
  spec?: ItemIconSpec | null;
  /** Jumlah total item → memilih gambar diamond. */
  qty?: number;
  size?: number;
  className?: string;
}) {
  const preset = spec?.preset ?? "diamond";
  const src =
    spec?.imageUrl ?? (preset === "diamond" && qty !== undefined ? ART[itemArtFor(qty)].src : null);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        loading="lazy"
        className={cx("item-icon flex-none object-contain", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  if (preset === "diamond") {
    return <span aria-hidden="true" className={cx("gem item-icon", className)} />;
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={cx("item-icon flex-none", className)}
    >
      {PATHS[preset]}
    </svg>
  );
}
