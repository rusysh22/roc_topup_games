/**
 * Kamus halaman pembayaran & status pesanan (02 §6.4, 08 P1–P6) — Bahasa Indonesia.
 */
const orderId = {
  metaTitle: "Pesanan {invoice}",
  invoice: "Invoice",
  payBefore: "Bayar sebelum",
  autoUpdate: "Halaman ini diperbarui otomatis.",
  steps: {
    waiting: "Menunggu pembayaran",
    paid: "Dibayar",
    processing: "Diproses",
    done: "Selesai",
  },
  processingNotes: ["Menghubungi server game…", "Mengirim item ke akunmu…"],
  branch: {
    ON_HOLD: {
      title: "Pembayaran ditahan untuk verifikasi",
      message:
        "Nominal yang diterima berbeda dari total tagihan. Tim kami sedang memeriksa pesanan ini.",
    },
    EXPIRED: {
      title: "Waktu pembayaran habis",
      message: "Batas waktu pembayaran sudah lewat. Buat pesanan baru jika ingin melanjutkan.",
    },
    CANCELLED: {
      title: "Pesanan dibatalkan",
      message: "Tagihan gagal dibuat di metode ini. Pilih metode lain atau buat pesanan ulang.",
    },
    FAILED: {
      title: "Pengiriman gagal",
      message: "Item gagal dikirim ke akun tujuan.",
    },
    REFUNDED: {
      title: "Dana dikembalikan",
      message: "Pembayaran telah dikembalikan.",
    },
  },
  paid: {
    title: "Pembayaran diterima",
    message: "Pesanan sudah dibayar dan masuk antrean pengiriman otomatis.",
  },
  success: {
    title: "Berhasil! Item sudah masuk",
    message: "Item telah dikirim ke akun tujuan.",
    buyAgain: "Beli lagi",
  },
  qris: {
    scan: "Scan dengan aplikasi e-wallet atau m-banking apa pun. Nominal harus sama persis.",
    download: "Unduh QR",
  },
  va: {
    number: "Nomor Virtual Account",
    title: "Cara bayar via Virtual Account",
    mbanking: "m-Banking",
    mbankingSteps: [
      "Buka menu Transfer / Virtual Account di aplikasi m-Banking.",
      "Masukkan nomor VA di atas dan pastikan nama penerima Rusydani Diamond.",
      "Periksa nominal tagihan lalu konfirmasi dengan PIN.",
    ],
    atm: "ATM",
    atmSteps: [
      "Pilih Transaksi Lainnya › Transfer › ke Virtual Account.",
      "Masukkan nomor VA di atas dan konfirmasi pembayaran.",
    ],
  },
  ewallet: {
    openApp: "Buka aplikasi {method}",
    note: "Atau scan kode QR di samping dari aplikasi {method}.",
  },
  retail: {
    codeLabel: "Kode pembayaran",
    note: "Tunjukkan kode pembayaran di atas ke kasir sebelum waktu habis.",
  },
  details: {
    title: "Detail pesanan",
    game: "Game",
    product: "Produk",
    account: "Akun",
    method: "Metode",
    subtotal: "Subtotal",
    fee: "Biaya",
    discount: "Diskon",
    total: "Total",
  },
  reorder: "Buat pesanan ulang",
  sandbox: {
    badge: "MODE UJI",
    title: "Simulasi gateway sandbox",
    hint: "Hanya tersedia di mode pengembangan. Mengirim webhook bertanda tangan ke server.",
    payExact: "Simulasikan bayar",
    payMismatch: "Nominal beda (ON_HOLD)",
    expire: "Kedaluwarsakan",
    sending: "Mengirim…",
    error: "Simulasi gagal dijalankan.",
  },
} as const;

export default orderId;
