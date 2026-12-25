/**
 * Saklar fitur storefront (feedback klien Maple, D-045). Nilai `NEXT_PUBLIC_*` ditanam saat
 * build, jadi berlaku sama di server & klien; mengubahnya perlu build ulang.
 *
 * Reseller BELUM diaktifkan klien: menu, halaman Akun › Reseller, endpoint upgrade, dan kolom
 * harga Reseller di Daftar Harga disembunyikan. Kode & CMS tetap ada; isi
 * `NEXT_PUBLIC_FEATURE_RESELLER=on` untuk menyalakan.
 */
export const RESELLER_ENABLED = process.env.NEXT_PUBLIC_FEATURE_RESELLER === "on";
