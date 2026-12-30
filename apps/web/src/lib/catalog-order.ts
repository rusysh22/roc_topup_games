import { contentLocale, type Locale } from "../i18n/config";

/**
 * Urutan tampil di toko (D-062): game menurut abjad nama yang TAMPIL di bahasa pengunjung,
 * nominal dari harga termurah. Mengembalikan array baru; urutan asal dipakai bila sama.
 */
export function byDisplayName<T>(
  items: readonly T[],
  locale: Locale,
  nameOf: (item: T) => { id: string; en?: string },
): T[] {
  const lang = contentLocale(locale);
  const collator = new Intl.Collator(lang, { sensitivity: "base", numeric: true });
  const shown = (item: T) => {
    const name = nameOf(item);
    return (name[lang] || name.id).trim();
  };
  return [...items].sort((a, b) => collator.compare(shown(a), shown(b)));
}

/** Item tanpa harga ditaruh paling akhir. */
export function byPrice<T>(items: readonly T[], priceOf: (item: T) => bigint | undefined): T[] {
  return [...items].sort((a, b) => {
    const x = priceOf(a);
    const y = priceOf(b);
    if (x === y) return 0;
    if (x === undefined) return 1;
    if (y === undefined) return -1;
    return x < y ? -1 : 1;
  });
}

/**
 * Varian region satu game (kolom "Grup region" di CMS sama) menjadi SATU entri di daftar toko;
 * region dipilih di halaman game (D-063). Wakil: varian Indonesia, lalu Urutan terkecil.
 * Posisi mengikuti kemunculan pertama grup. Game tanpa grup tidak berubah.
 */
export function onePerRegionGroup<T>(
  items: readonly T[],
  gameOf: (item: T) => { regionGroup: string; region: string; sortOrder: number },
): { item: T; variants: T[] }[] {
  const groups = new Map<string, T[]>();
  items.forEach((item, i) => {
    const key = gameOf(item).regionGroup.trim();
    const id = key ? `group:${key}` : `single:${i}`;
    const list = groups.get(id);
    if (list) list.push(item);
    else groups.set(id, [item]);
  });
  const rank = (item: T) => (gameOf(item).region.trim().toUpperCase() === "ID" ? 0 : 1);
  return [...groups.values()].map((variants) => ({
    item: variants.reduce((best, v) =>
      rank(v) - rank(best) < 0 ||
      (rank(v) === rank(best) && gameOf(v).sortOrder < gameOf(best).sortOrder)
        ? v
        : best,
    ),
    variants,
  }));
}
