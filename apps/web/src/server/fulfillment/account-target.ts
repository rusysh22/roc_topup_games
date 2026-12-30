/**
 * Pisahkan data akun toko menjadi ID utama, zona/server, dan info tambahan untuk API supplier.
 * Game hasil migrasi memakai kunci berurutan (`userId`, `field2`/`server`, `field3`/`server2`),
 * lihat `legacy-catalog.ts`. Urutan objek tidak dipakai karena JSONB tidak menjaganya.
 */
export function splitAccount(account: Record<string, string>): {
  userId: string;
  zoneId: string;
  extra: string;
} {
  const left = new Map(Object.entries(account).map(([k, v]) => [k, v.trim()]));
  const take = (test: (key: string) => boolean): string => {
    for (const [key, value] of left) {
      if (!test(key)) continue;
      left.delete(key);
      return value;
    }
    return "";
  };
  const isZone = (k: string) => /^(zone|server)(_?id)?$/i.test(k);
  const isSecondary = (k: string) => isZone(k) || /^(field|server)\d+$/i.test(k);

  let userId = take((k) => /^user_?id$/i.test(k));
  if (!userId) userId = take((k) => !isSecondary(k));
  const zoneId = take(isZone) || take((k) => /^field2$/i.test(k));
  const extra = take(() => true);
  return { userId, zoneId, extra };
}
