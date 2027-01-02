/** Grup menu sidebar yang sudah diterjemahkan dan sudah difilter izin peran di server. */
export type NavGroup<I extends { label: string }> = { id: string; label: string; items: I[] };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/**
 * Pencarian menu sidebar (D-072): setiap kata harus ada di nama menu atau nama grupnya,
 * urutan bebas. "pesanan refund" menemukan Refund di grup Pesanan; mengetik nama grup
 * menampilkan seluruh isinya. Hanya menyaring menu yang diberikan, jadi tidak pernah
 * memunculkan menu di luar izin peran.
 */
export function filterNav<I extends { label: string }>(
  groups: readonly NavGroup<I>[],
  query: string,
): NavGroup<I>[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...groups];
  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => {
        const hay = `${norm(g.label)} ${norm(i.label)}`;
        return words.every((w) => hay.includes(w));
      }),
    }))
    .filter((g) => g.items.length > 0);
}
