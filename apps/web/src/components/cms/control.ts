import { cx } from "@/lib/cx";

/** Lebar kontrol per jenis isian: angka pendek tidak perlu selebar kalimat. */
export type ControlWidth = "number" | "money" | "date" | "select" | "full";

export const CONTROL_WIDTH: Record<ControlWidth, string> = {
  number: "max-w-[200px] max-[600px]:max-w-none",
  money: "max-w-[240px] max-[600px]:max-w-none",
  date: "max-w-[240px] max-[600px]:max-w-none",
  select: "max-w-[360px] max-[600px]:max-w-none",
  full: "",
};

/** Kelas satu-satunya untuk kotak isian CMS: tinggi, garis, fokus, dan mode baca sama. */
export const inputCls = (invalid = false, extra?: string) =>
  cx(
    "block w-full rounded-xs border bg-graphite px-3 text-[14px] text-bone outline-none transition-colors duration-[140ms] placeholder:text-ash",
    "disabled:cursor-default disabled:border-transparent disabled:bg-transparent disabled:px-0 disabled:text-bone",
    invalid ? "border-peach" : "border-steel focus:border-bone",
    extra,
  );

export const CONTROL_H = "h-11";

/** Pemilih berkas: tombol "Pilih file" bergaya sama dengan tombol sekunder. */
export const fileCls =
  "block w-full min-w-0 text-[13px] text-fog file:mr-3 file:h-9 file:cursor-pointer file:border file:border-steel file:bg-transparent file:px-3 file:font-semibold file:text-bone hover:file:border-bone";
