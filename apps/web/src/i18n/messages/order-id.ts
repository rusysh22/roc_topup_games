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
      message: "Batas waktu pembayaran sudah lewat. Tekan Bayar ulang untuk mendapat tagihan baru.",
    },
    CANCELLED: {
      title: "Pesanan dibatalkan",
      message: "Tagihan gagal dibuat di metode ini. Pilih metode lain atau buat pesanan ulang.",
    },
    FAILED: {
      title: "Pengiriman gagal",
      message:
        "Item gagal dikirim ke akun tujuan. Hubungi CS kami untuk pengecekan dan tindak lanjut pengembalian dana.",
      invalidTarget:
        "ID akun atau server tujuan ditolak supplier. Periksa ID akun lalu hubungi CS kami untuk tindak lanjut.",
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
  gameLogin: {
    title: "Kirim data login ke admin",
    message:
      "Pesanan ini membutuhkan login ke akun game. Kirim data login lewat WhatsApp bersama nomor pesanan agar bisa diproses. Jangan bagikan ke nomor lain.",
    button: "Kirim lewat WhatsApp",
    noNumber:
      "Nomor WhatsApp admin belum tersedia. Hubungi kami lewat kontak di bagian bawah halaman.",
    waText: "Halo admin, saya mau kirim data login untuk pesanan {invoice} ({item}).",
  },
  manualQueue: {
    title: "Sedang diproses tim kami",
    message:
      "Pembayaran sudah diterima. Tim kami memproses pengiriman item ini secara manual sesuai antrean.",
    position: "Antrean #{pos}",
    slaLabel: "Target selesai (SLA)",
    timeline: "Perkembangan pesanan",
  },
  timeline: {
    PAID: "Pembayaran diterima",
    FULFILL_STARTED: "Mengirim ke supplier",
    FULFILL_RETRY: "Mencoba ulang pengiriman",
    FULFILL_FAILED: "Pengiriman gagal",
    FULFILL_SUCCESS: "Item terkirim",
    MANUAL_QUEUED: "Masuk antrean proses manual",
    MANUAL_TASK_UPDATED: "Sedang dikerjakan admin",
    MANUAL_ON_HOLD: "Ditahan sementara untuk pemeriksaan",
    MANUAL_SUCCESS: "Selesai diproses manual",
    MANUAL_FAILED: "Proses manual gagal",
    FULFILL_TIMEOUT_ALERT: "Menunggu konfirmasi supplier lebih lanjut",
    OTHER: "Pembaruan status",
  },
  success: {
    badge: "Transaksi berhasil",
    title: "Berhasil! Item sudah masuk",
    message: "Item telah dikirim ke akun tujuan.",
    itemLabel: "Item diterima",
    pointsLabel: "Poin didapat",
    completedAt: "Selesai pada {time}",
    serialLabel: "Nomor seri / referensi",
    proofLabel: "Bukti pengiriman",
    proofAlt: "Bukti penyelesaian pesanan",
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
      "Masukkan nomor VA di atas dan pastikan nama penerima Maple TopUp.",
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
    pointsDiscount: "Potongan poin",
    total: "Total",
  },
  reorder: "Buat pesanan ulang",
  repay: {
    cta: "Bayar ulang",
    sending: "Membuat tagihan baru…",
    note: "Tagihan baru memakai item, akun & metode yang sama dengan harga terkini.",
    error: 'Tagihan baru belum bisa dibuat. Silakan pakai "Buat pesanan ulang".',
  },
  contactCs: "Hubungi CS",
  sandbox: {
    badge: "MODE UJI",
    title: "Simulasi gateway sandbox",
    hint: "Hanya tersedia di mode pengembangan. Mengirim webhook bertanda tangan ke server.",
    payExact: "Simulasikan bayar",
    payMismatch: "Nominal beda (ON_HOLD)",
    expire: "Kedaluwarsakan",
    fulfillTitle: "Simulasi supplier sandbox",
    fulfillHint:
      "Dipakai untuk memicu outbox atau callback supplier bertanda tangan di pengembangan.",
    dispatchNow: "Jalankan pengiriman sekarang",
    callbackSuccess: "Callback supplier SUKSES",
    callbackFail: "Callback supplier GAGAL",
    sending: "Mengirim…",
    error: "Simulasi gagal dijalankan.",
  },
  review: {
    submittedTitle: "Ulasanmu terkirim",
    title: "Beri ulasan",
    subtitle: "Bagikan pengalamanmu untuk membantu pembeli lain.",
    ratingLabel: "Pilih rating bintang",
    starAria: "{n} bintang",
    placeholder: "Tulis komentar singkat (maks 300 karakter)…",
    submit: "Kirim ulasan",
    submitting: "Mengirim…",
    alreadyReviewed: "Pesanan ini sudah pernah diulas.",
    error: "Gagal menyimpan ulasan. Coba lagi.",
  },
} as const;

export default orderId;
