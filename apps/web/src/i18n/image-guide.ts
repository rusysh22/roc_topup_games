import type { FieldKey } from "./fields";

/** Bidang pada pratinjau panduan, dalam persen dari gambar: [kiri, atas, lebar, tinggi]. */
type Zone = readonly [number, number, number, number];
type Text = { id: string; en: string };

export type ImageGuide = {
  /** Ukuran terbaik (px); rasionya juga dipakai untuk kotak pratinjau. */
  width: number;
  height: number;
  ratio: string;
  /** Tempat gambar tampil di toko. */
  shown: Text;
  /** Letak objek utama & apa yang terpotong. */
  position: Text;
  tips: Text;
  /** Gambar tampil utuh di toko (tidak dipotong). */
  uncropped?: boolean;
  /** Area aman untuk objek utama. */
  subject: Zone;
  /** Area yang tertutup tulisan / memudar. */
  covered?: Zone;
};

/** Gambar kartu nominal: sama untuk kategori, grup, dan satu nominal. */
const ITEM_IMAGE: ImageGuide = {
  width: 512,
  height: 512,
  ratio: "1:1",
  shown: {
    id: "Kartu nominal di halaman top up, ringkasan pesanan, dan halaman pesanan selesai.",
    en: "Item cards on the top-up page, the order summary, and the completed order page.",
  },
  position: {
    id: "Taruh benda tepat di tengah dan hampir memenuhi kotak, agar tidak terlihat kecil. Gambar tidak dipotong.",
    en: "Centre the object and let it almost fill the square so it does not look small. The image is not cropped.",
  },
  tips: {
    id: "Paling bagus PNG berlatar transparan. Bila latarnya polos, nyalakan pilihan hapus latar. Minimal 128 × 128 px.",
    en: "A PNG with a transparent background works best. If the background is plain, turn on background removal. At least 128 × 128 px.",
  },
  uncropped: true,
  subject: [8, 8, 84, 84],
};

/**
 * Panduan gambar untuk tombol "i" di CMS. Angka mengikuti cara gambar benar-benar tampil di toko:
 * bila rasio/letak di komponen toko berubah, perbarui juga di sini.
 */
export const IMAGE_GUIDES: Partial<Record<FieldKey, ImageGuide>> = {
  // GameCard 3:4; ikon persegi & kepala halaman game memotong bagian tengah.
  "game.cover": {
    width: 900,
    height: 1200,
    ratio: "3:4",
    shown: {
      id: "Kartu game di beranda dan katalog, Terlaris, pencarian, kepala halaman top up, dan gambar saat tautan dibagikan. Dipakai juga di kartu promo yang tidak punya gambar.",
      en: "Game cards on the home page and catalogue, Best sellers, search, the top-up page header, and the picture shown when a link is shared. Also used on promo cards that have no image.",
    },
    position: {
      id: "Taruh wajah atau logo di tengah. Bagian atas dan bawah terpotong di tempat yang berbentuk persegi atau melebar.",
      en: "Keep the face or logo in the centre. The top and bottom are cropped wherever the space is square or wide.",
    },
    tips: {
      id: "Kosongkan pojok kiri bawah untuk label region. Nama game tidak perlu ditulis karena sudah ada di bawah kartu.",
      en: "Leave the bottom-left corner free for the region label. No need to write the game name; it already sits below the card.",
    },
    subject: [15, 25, 70, 50],
    covered: [0, 86, 45, 14],
  },
  "game.icon": {
    width: 512,
    height: 512,
    ratio: "1:1",
    shown: {
      id: "Belum tampil di toko: saat ini semua tempat memakai Sampul. Boleh dikosongkan.",
      en: "Not shown in the store yet: every place currently uses the Cover. You can leave it empty.",
    },
    position: {
      id: "Taruh logo tepat di tengah dan hampir memenuhi kotak.",
      en: "Centre the logo and let it almost fill the square.",
    },
    tips: {
      id: "Hindari tulisan kecil karena ikon tampil kecil.",
      en: "Avoid small text because icons are shown small.",
    },
    subject: [10, 10, 80, 80],
  },
  // HeroBanner: 16:6, HP 4:3 (hanya 50% bagian tengah yang terlihat), teks kiri maks 56%.
  "banner.image": {
    width: 1920,
    height: 720,
    ratio: "16:6",
    shown: {
      id: "Banner besar yang bergeser di bagian atas beranda.",
      en: "The large sliding banner at the top of the home page.",
    },
    position: {
      id: "Taruh objek utama sedikit di kanan tengah. Sisi kiri digelapkan untuk judul dan tombol. Di HP hanya separuh bagian tengah yang terlihat, jadi jangan taruh hal penting di ujung kanan.",
      en: "Place the main subject slightly right of centre. The left side is darkened for the title and button. On phones only the middle half is visible, so keep nothing important at the far right.",
    },
    tips: {
      id: "Jangan menulis teks di dalam gambar karena judul sudah diisi di form ini.",
      en: "Do not put text inside the image; the title comes from this form.",
    },
    subject: [52, 10, 23, 80],
    covered: [0, 0, 50, 100],
  },
  // PromoArt: gambar mengisi 70% kanan kartu, ±16:9; tepi kirinya memudar ke tulisan.
  "promoCode.image": {
    width: 1280,
    height: 720,
    ratio: "16:9",
    shown: {
      id: "Sisi kanan kartu promo, di beranda dan halaman promo. Tanpa gambar, kartu memakai sampul game.",
      en: "The right side of the promo card, on the home page and the promo page. Without an image the card uses the game cover.",
    },
    position: {
      id: "Taruh objek utama di tengah agak ke kanan. Sisi kiri gambar memudar ke tulisan promo, dan tepi atas serta bawah bisa sedikit terpotong.",
      en: "Place the main subject in the centre, slightly to the right. The left side fades into the promo text, and the top and bottom edges may be cropped a little.",
    },
    tips: {
      id: "Nilai diskon dan kode sudah tampil di kartu, jadi tidak perlu ditulis di gambar.",
      en: "The discount and code are already on the card, so there is no need to write them on the image.",
    },
    subject: [42, 15, 50, 70],
    covered: [0, 0, 38, 100],
  },
  "icon.image": ITEM_IMAGE,
  "sku.image": ITEM_IMAGE,
  "notice.image": {
    width: 1200,
    height: 675,
    ratio: "16:9",
    shown: {
      id: "Bagian atas pop up, di atas isi teks, saat pembeli membuka game di kategori ini atau memilih grup nominalnya.",
      en: "At the top of the pop-up, above the text, when a buyer opens a game in this category or picks this item group.",
    },
    position: {
      id: "Bebas, karena seluruh gambar tampil tanpa dipotong. Gambar tegak akan mengecil agar muat di layar.",
      en: "Anywhere, because the whole image is shown uncropped. Tall images shrink to fit the screen.",
    },
    tips: {
      id: "Untuk tangkapan layar, potong hanya bagian yang penting dan beri tanda, mis. letak ID, supaya terbaca di HP.",
      en: "For screenshots, crop to the part that matters and mark it, e.g. where the ID is, so it stays readable on phones.",
    },
    uncropped: true,
    subject: [4, 6, 92, 88],
  },
  "article.image": {
    width: 1600,
    height: 900,
    ratio: "16:9",
    shown: {
      id: "Kartu artikel, bagian atas halaman artikel, dan gambar saat tautan dibagikan. Tanpa gambar, kartu memakai bidang polos.",
      en: "Article cards, the top of the article page, and the picture shown when a link is shared. Without an image the card uses a plain panel.",
    },
    position: {
      id: "Taruh objek utama di tengah. Kosongkan pojok kiri atas karena tertutup label artikel.",
      en: "Place the main subject in the centre. Leave the top-left corner free; the article label covers it.",
    },
    tips: {
      id: "Bila ada tulisan di gambar, buat besar agar terbaca di kartu kecil.",
      en: "If the image contains text, make it large so it is readable on small cards.",
    },
    subject: [20, 15, 60, 70],
    covered: [0, 0, 26, 18],
  },
};
