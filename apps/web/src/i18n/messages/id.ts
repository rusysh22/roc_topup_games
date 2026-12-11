/**
 * Kamus Bahasa Indonesia — sumber kebenaran bentuk kunci.
 * `en.ts` wajib bertipe sama; `tests/unit/i18n.test.ts` menolak kunci yang tidak sinkron.
 *
 * Aturan penamaan: `<area>.<kunci>` (mis. `home.title`, `common.language`).
 * Placeholder memakai `{nama}`; isi lewat `t("kunci", { nama: nilai })`.
 * Gaya: kalimat pendek, kata kerja langsung (07 §2) — "Pilih nominal", bukan "Unleash".
 */
import cmsId from "./cms-id";

const id = {
  common: {
    language: "Bahasa",
    indonesian: "Indonesia",
    english: "Inggris",
    toEnglish: "Switch to English",
    toIndonesian: "Ganti ke Bahasa Indonesia",
    loading: "Memuat…",
    processing: "Memproses…",
    error: "Terjadi kesalahan",
    errorMessage: "Halaman ini gagal dimuat. Coba lagi sebentar lagi.",
    retry: "Coba lagi",
    backHome: "Kembali ke beranda",
    close: "Tutup",
    copy: "Salin",
    copied: "Tersalin",
    showMore: "Tampilkan lebih banyak",
    showLess: "Tampilkan lebih sedikit",
  },
  meta: {
    title: "Rusydani Diamond — Top up game cepat & otomatis",
    description: "Top up game & produk digital, cepat dan otomatis.",
  },
  brand: {
    first: "Rusydani",
    second: "Diamond",
  },
  header: {
    home: "Rusydani Diamond, ke beranda",
    search: "Cari",
    searchPlaceholder: "Cari game, voucher, pulsa…",
    signIn: "Masuk",
  },
  footer: {
    about: "Tentang",
    terms: "Syarat & ketentuan",
    privacy: "Kebijakan privasi",
    faq: "FAQ",
    contact: "Hubungi CS",
    nav: "Tautan situs",
    note: "Harga sudah termasuk pajak. Pembayaran diproses oleh mitra resmi.",
  },
  home: {
    title: "Rusydani Diamond",
    description: "Top up game & produk digital, cepat dan otomatis.",
    promoRegion: "Promo",
    slideLabel: "Slide {current} dari {total}",
    continueTitle: "Lanjutkan top up",
    flashSale: "Flash sale",
    endsIn: "Berakhir dalam",
    stock: "Sisa {left} dari {total}",
    hotTitle: "Terlaris bulan ini",
    categories: "Kategori produk",
    trustLabel: "Fakta Rusydani Diamond",
    trustTransactions: "transaksi sukses",
    trustDelivery: "rata-rata waktu kirim",
    trustSeconds: "dtk",
    trustRating: "dari {count} ulasan",
    trustMethods: "metode pembayaran",
    emptyTitle: "Katalog sedang disiapkan",
    emptyMessage: "Produk akan tampil di sini segera. Coba lagi nanti.",
  },
  category: {
    games: "Games",
    voucher: "Voucher",
    pulsa: "Pulsa & Data",
    ewallet: "E-Wallet",
    live: "Live Streaming",
  },
  toast: {
    region: "Notifikasi",
    dismiss: "Tutup notifikasi",
  },
  countdown: {
    hours: "jam",
    minutes: "menit",
    seconds: "detik",
  },
  cms: cmsId,
  health: {
    ok: "ok",
  },
  notFound: {
    title: "Halaman tidak ditemukan",
    message: "Alamat ini tidak ada. Periksa kembali tautannya.",
  },
} as const;

export default id;

/** Lebar tipe literal (`"Bahasa"`) → `string`, agar `en.ts` bisa berisi teks Inggris. */
type Widen<T> = {
  [K in keyof T]: T[K] extends string ? string : Widen<T[K]>;
};

/** Bentuk kontrak kamus: kunci wajib sama persis dengan `id`, nilainya bebas string. */
export type Messages = Widen<typeof id>;
