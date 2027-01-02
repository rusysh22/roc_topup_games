import { contentLocale, type ContentLocale, type Locale } from "./config";

/**
 * Registry kode — 09 §6. Setiap enum yang tampil di UI lewat sini: label + bantuan ID/EN +
 * nada warna (09 §3). Nama teknis hanya di tooltip.
 *  volt = aktif/sukses · peach = bahaya/gagal · bone = menunggu/proses (pulse = titik berdenyut)
 *  fog = netral/arsip
 * Status admin (D-044): success = hijau (selesai), warning = kuning (menunggu/perlu perhatian),
 *  info = biru (sedang diproses), peach = merah (gagal), fog = abu (netral), volt = ungu (aksen).
 *  Revisi feedback klien: + teal, orange, pink, gold agar tiap status dalam SATU kelompok
 *  (mis. status order) berwarna beda — diuji di tests/unit/code-tones.test.ts.
 */
export type CodeTone =
  | "volt"
  | "peach"
  | "bone"
  | "fog"
  | "success"
  | "warning"
  | "info"
  | "teal"
  | "orange"
  | "pink"
  | "gold";
type Entry = {
  label: Record<ContentLocale, string>;
  help: Record<ContentLocale, string>;
  tone: CodeTone;
  pulse?: boolean;
};

const c = (
  idLabel: string,
  enLabel: string,
  tone: CodeTone,
  idHelp = "",
  enHelp = "",
  pulse = false,
): Entry => ({
  label: { id: idLabel, en: enLabel },
  help: { id: idHelp, en: enHelp },
  tone,
  ...(pulse && { pulse }),
});

export const CODES = {
  publishStatus: {
    DRAFT: c("Draft", "Draft", "warning", "Belum tampil di toko.", "Not shown in the store yet."),
    ACTIVE: c("Aktif", "Active", "success", "Tampil di toko.", "Shown in the store."),
    ARCHIVED: c("Arsip", "Archived", "fog", "Disembunyikan permanen.", "Hidden permanently."),
  },
  deliveryType: {
    AUTO: c(
      "Otomatis",
      "Instant",
      "volt",
      "Dikirim otomatis lewat supplier.",
      "Delivered automatically via supplier.",
    ),
    MANUAL: c(
      "Manual",
      "Manual",
      "bone",
      "Diproses manual oleh tim.",
      "Processed manually by the team.",
    ),
  },
  priceTier: {
    COMMON: c(
      "Common",
      "Common",
      "info",
      "Pengunjung dan pengguna terdaftar.",
      "Visitors and registered users.",
    ),
    RESELLER: c(
      "Reseller",
      "Reseller",
      "volt",
      "Harga khusus reseller, boleh memakai API.",
      "Special reseller prices, may use the API.",
    ),
  },
  pricingMode: {
    MANUAL: c("Manual", "Manual", "bone", "Harga diisi sendiri.", "Prices entered by hand."),
    MARKUP: c(
      "Markup",
      "Markup",
      "teal",
      "Harga = modal + markup, dibulatkan.",
      "Price = cost + markup, rounded.",
    ),
  },
  active: {
    yes: c("Aktif", "Active", "success"),
    no: c("Nonaktif", "Inactive", "fog"),
  },
  inactiveReason: {
    LOSS_GUARD: c(
      "Guard rugi",
      "Loss guard",
      "peach",
      "Modal melebihi harga jual.",
      "Cost is above the selling price.",
    ),
  },
  cmsRole: {
    OWNER: c("Owner", "Owner", "volt", "Akses penuh.", "Full access."),
    OPS: c(
      "Admin Ops",
      "Ops admin",
      "info",
      "Pesanan, katalog, promo.",
      "Orders, catalog, promotions.",
    ),
    CS: c("CS", "Support", "teal", "Pesanan & refund ke saldo.", "Orders & refunds to balance."),
    FINANCE: c("Finance", "Finance", "gold", "Laporan, refund, audit.", "Reports, refunds, audit."),
    CONTENT: c(
      "Konten",
      "Content",
      "pink",
      "Promo, banner & konten.",
      "Promotions, banners & content.",
    ),
  },
  cmsAccount: {
    LINKED: c(
      "Terhubung",
      "Linked",
      "success",
      "Sudah masuk dengan akun email ini.",
      "Has signed in with this email account.",
    ),
    INVITED: c(
      "Menunggu",
      "Pending",
      "warning",
      "Diundang, belum masuk ke CMS.",
      "Invited, has not signed in to the CMS yet.",
      true,
    ),
  },
  twoFa: {
    on: c("Aktif", "On", "success", "Verifikasi 2 langkah aktif.", "Two-step verification is on."),
    off: c(
      "Belum",
      "Off",
      "peach",
      "Wajib diaktifkan sebelum bisa membuka CMS.",
      "Must be turned on before the CMS can be opened.",
    ),
  },
  accountFieldType: {
    text: c("Teks", "Text", "fog"),
    number: c("Angka", "Number", "info"),
    select: c("Pilihan", "Choice", "teal"),
  },
  auditAction: {
    create: c("Dibuat", "Created", "success"),
    update: c("Diubah", "Updated", "info"),
    activate: c("Diaktifkan", "Activated", "teal"),
    deactivate: c("Dinonaktifkan", "Deactivated", "fog"),
    costChange: c("Modal berubah", "Cost changed", "gold"),
    retry: c("Proses ulang", "Retried", "orange"),
    switch_supplier: c("Ganti supplier", "Switched supplier", "info"),
    manual_success: c("Sukses manual", "Marked manual success", "teal"),
    manual_update: c("Antrean manual diubah", "Manual task updated", "info"),
    resolve_alert: c("Alert diselesaikan", "Alert resolved", "teal"),
    sync_prices: c("Sinkron supplier", "Supplier synced", "gold"),
    loss_guard: c("Guard rugi", "Loss guard", "peach"),
    wallet_adjust_request: c("Ajukan penyesuaian", "Adjustment requested", "warning"),
    wallet_adjust_approve: c("Setujui penyesuaian", "Adjustment approved", "success"),
    wallet_adjust_reject: c("Tolak penyesuaian", "Adjustment rejected", "peach"),
    refund_balance: c("Refund ke saldo", "Refunded to balance", "volt"),
    refund_manual: c("Refund manual", "Manual refund", "pink"),
    refund_review: c("Tinjau refund", "Refund under review", "info"),
    refund_approve: c("Setujui refund", "Refund approved", "success"),
    refund_reject: c("Tolak refund", "Refund rejected", "peach"),
    refund_paid: c("Transfer refund", "Refund transferred", "teal"),
    reseller_approve: c("Setujui reseller", "Reseller approved", "teal"),
    reseller_reject: c("Tolak reseller", "Reseller rejected", "pink"),
    release_hold: c("Lepas tahanan", "Hold released", "orange"),
    export: c("Data diunduh", "Data exported", "bone"),
    reconcile_review: c("Rekonsiliasi ditinjau", "Reconciliation reviewed", "success"),
  },
  auditEntity: {
    Category: c("Kategori", "Category", "fog"),
    Game: c("Game", "Game", "fog"),
    SkuGroup: c("Grup SKU", "SKU group", "fog"),
    Sku: c("SKU", "SKU", "fog"),
    AccountSchema: c("Skema input akun", "Account schema", "fog"),
    Banner: c("Banner", "Banner", "fog"),
    PromoCode: c("Kode promo", "Promo code", "fog"),
    FlashSale: c("Flash sale", "Flash sale", "fog"),
    Announcement: c("Pengumuman", "Announcement", "fog"),
    CmsPage: c("Halaman statis", "Static page", "fog"),
    Faq: c("FAQ", "FAQ", "fog"),
    SearchAlias: c("Alias pencarian", "Search alias", "fog"),
    CmsUser: c("Pengguna CMS", "CMS user", "fog"),
    PaymentMethod: c("Metode bayar", "Payment method", "fog"),
    Supplier: c("Supplier", "Supplier", "fog"),
    SkuSupplier: c("Pemetaan SKU-Supplier", "SKU-Supplier mapping", "fog"),
    Order: c("Pesanan", "Order", "fog"),
    RefundRequest: c("Permintaan refund", "Refund request", "fog"),
    ManualTask: c("Tugas manual", "Manual task", "fog"),
    User: c("Pelanggan", "Customer", "fog"),
    WalletAdjustRequest: c("Penyesuaian saldo", "Balance adjustment", "fog"),
    ResellerApplication: c("Pendaftaran reseller", "Reseller application", "fog"),
    Setting: c("Pengaturan toko", "Store settings", "fog"),
    NotificationTemplate: c("Template notifikasi", "Notification template", "fog"),
    Review: c("Ulasan", "Review", "fog"),
    BlacklistEntry: c("Daftar hitam", "Blacklist entry", "peach"),
    ReconciliationRun: c("Rekonsiliasi harian", "Daily reconciliation", "volt"),
    Article: c("Artikel", "Article", "fog"),
    ResellerApiKey: c("Kunci API reseller", "Reseller API key", "fog"),
    Report: c("Laporan", "Report", "fog"),
    AuditLog: c("Log audit", "Audit log", "fog"),
    SecurityEvent: c("Riwayat serangan", "Attack history", "fog"),
    OrderEvent: c("Jejak pesanan", "Order trail", "fog"),
  },
  notificationChannel: {
    WHATSAPP: c("WhatsApp", "WhatsApp", "volt"),
    EMAIL: c("Email", "Email", "bone"),
    IN_APP: c("In-App", "In-App", "fog"),
  },
  notificationEvent: {
    ORDER_CREATED: c("Pesanan dibuat", "Order created", "info"),
    PAYMENT_RECEIVED: c("Pembayaran diterima", "Payment received", "teal"),
    ORDER_SUCCESS: c("Pesanan sukses", "Order completed", "success"),
    ORDER_FAILED: c("Pesanan gagal", "Order failed", "peach"),
    MANUAL_UPDATE: c("Update antrean manual", "Manual queue update", "orange"),
    PAYMENT_REMINDER: c("Pengingat kedaluwarsa", "Payment reminder", "warning"),
    WALLET_MOVEMENT: c("Mutasi saldo", "Wallet movement", "gold"),
    REFUND_UPDATE: c("Status refund", "Refund status", "volt"),
  },
  notificationStatus: {
    QUEUED: c("Antrean", "Queued", "warning"),
    SENT: c("Terkirim", "Sent", "success"),
    NOT_CONFIGURED: c("Belum dikonfigurasi", "Not configured", "orange"),
    FAILED: c("Gagal", "Failed", "peach"),
    SKIPPED: c("Dilewati", "Skipped", "fog"),
  },
  reviewHidden: {
    no: c("Tampil", "Visible", "success"),
    yes: c("Disembunyikan", "Hidden", "peach"),
  },
  orderStatus: {
    AWAITING_PAYMENT: c("Menunggu bayar", "Awaiting payment", "warning", "", "", true),
    PAID: c("Dibayar", "Paid", "teal"),
    PROCESSING: c("Diproses", "Processing", "info", "", "", true),
    MANUAL_QUEUE: c("Antrean manual", "Manual queue", "orange"),
    ON_HOLD: c("Ditahan (verifikasi)", "On hold", "pink"),
    SUCCESS: c("Selesai", "Completed", "success"),
    FAILED: c("Gagal", "Failed", "peach"),
    REFUNDED: c("Dikembalikan", "Refunded", "volt"),
    EXPIRED: c("Kedaluwarsa", "Expired", "fog"),
    CANCELLED: c("Dibatalkan", "Cancelled", "bone"),
  },
  refundStatus: {
    REQUESTED: c(
      "Diajukan",
      "Requested",
      "warning",
      "Baru masuk, belum ditinjau.",
      "New, not reviewed yet.",
      true,
    ),
    REVIEWING: c(
      "Ditinjau",
      "Under review",
      "info",
      "Bukti dan status supplier sedang dicek.",
      "Evidence and supplier status are being checked.",
      true,
    ),
    APPROVED: c(
      "Disetujui",
      "Approved",
      "teal",
      "Menunggu transfer ke rekening / e-wallet pembeli.",
      "Waiting for the transfer to the buyer's account.",
    ),
    REFUNDED: c("Dana dikembalikan", "Refunded", "success"),
    REJECTED: c("Ditolak", "Rejected", "peach"),
  },
  refundReason: {
    NOT_RECEIVED: c("Item belum masuk", "Item not received", "peach"),
    PARTIAL: c("Jumlah kurang", "Amount is short", "orange"),
    WRONG_ID: c("Salah ID", "Wrong ID", "pink"),
    TOO_LONG: c("Terlalu lama", "Taking too long", "warning"),
    OTHER: c("Lainnya", "Other", "fog"),
  },
  refundDestination: {
    BALANCE: c("Saldo Maple", "Maple Balance", "volt"),
    TRANSFER: c("Bank / e-wallet", "Bank / e-wallet", "teal"),
  },
  paymentStatus: {
    PENDING: c("Menunggu", "Pending", "warning", "", "", true),
    PAID: c("Dibayar", "Paid", "success"),
    EXPIRED: c("Kedaluwarsa", "Expired", "fog"),
    FAILED: c("Gagal", "Failed", "peach"),
  },
  paymentGroup: {
    BALANCE: c("Saldo Maple", "Maple Balance", "volt"),
    QRIS: c("QRIS", "QRIS", "info"),
    EWALLET: c("E-Wallet", "E-Wallet", "teal"),
    VA: c("Virtual Account", "Virtual Account", "orange"),
    RETAIL: c("Gerai retail", "Retail store", "pink"),
  },
  feePaidBy: {
    BUYER: c("Pembeli", "Buyer", "fog"),
    STORE: c("Toko", "Store", "volt"),
  },
  fulfillmentStatus: {
    QUEUED: c("Antrean", "Queued", "warning"),
    SENT: c("Dikirim (menunggu)", "Sent (pending)", "info", "", "", true),
    SUCCESS: c("Sukses", "Success", "success"),
    RETRYING: c("Coba ulang", "Retrying", "orange", "", "", true),
    FAILED: c("Gagal", "Failed", "peach"),
  },
  promoType: {
    PERCENT: c("Persentase", "Percentage", "volt"),
    FLAT: c("Nominal tetap", "Flat amount", "bone"),
  },
  announcementTone: {
    // Feedback R9: warna kontras. Kode lama "volt"/"fog" tetap terbaca → biru muda.
    info: c("Biru muda (info)", "Light blue (info)", "info"),
    success: c("Hijau (kabar baik)", "Green (good news)", "success"),
    peach: c("Merah (peringatan)", "Red (alert)", "peach"),
    volt: c("Biru muda (info)", "Light blue (info)", "info"),
    fog: c("Biru muda (info)", "Light blue (info)", "info"),
  },
  blacklistKind: {
    PHONE: c("Nomor WhatsApp", "Phone number", "peach"),
    EMAIL: c("Alamat email", "Email address", "orange"),
    GAME_ID: c("ID akun game", "Game ID", "pink"),
    IP: c("Alamat IP", "IP address", "volt"),
  },
  reconCategory: {
    MATCHED: c("Cocok", "Matched", "success"),
    PAID_WITHOUT_ORDER: c("Dibayar tanpa order", "Paid without order", "peach"),
    ORDER_SUCCESS_NO_SUPPLIER: c(
      "Order sukses tanpa supplier",
      "Order succeeded without supplier",
      "orange",
    ),
    AMOUNT_MISMATCH: c("Nominal / status selisih", "Amount or hold mismatch", "warning"),
    SUPPLIER_SUCCESS_ORDER_FAILED: c(
      "Supplier sukses tapi order gagal",
      "Supplier succeeded, order failed",
      "pink",
    ),
  },
  promoRedemptionStatus: {
    RESERVED: c(
      "Dipesan",
      "Reserved",
      "warning",
      "Kuota dipegang sampai pesanan dibayar atau kedaluwarsa.",
      "Quota held until the order is paid or expires.",
    ),
    USED: c(
      "Terpakai",
      "Used",
      "success",
      "Pesanan dibayar; promo terpakai.",
      "Order paid; promo used.",
    ),
    RELEASED: c(
      "Dilepas",
      "Released",
      "fog",
      "Pesanan batal/kedaluwarsa; kuota kembali.",
      "Order cancelled or expired; quota returned.",
    ),
  },
  orderChannel: {
    WEB: c("Toko", "Store", "fog"),
    API: c("API reseller", "Reseller API", "bone"),
  },
  walletEntryType: {
    TOPUP: c("Isi saldo", "Top up", "success"),
    PURCHASE: c("Pembelian", "Purchase", "fog"),
    REFUND: c("Refund", "Refund", "info"),
    ADJUST: c("Penyesuaian", "Adjustment", "warning"),
  },
  walletAdjustStatus: {
    PENDING: c("Menunggu", "Pending", "warning"),
    APPROVED: c("Disetujui", "Approved", "success"),
    REJECTED: c("Ditolak", "Rejected", "peach"),
  },
  resellerAppStatus: {
    PENDING: c("Menunggu tinjauan", "Awaiting review", "warning"),
    AWAITING_PAYMENT: c("Menunggu bayar", "Awaiting payment", "bone"),
    APPROVED: c("Disetujui", "Approved", "success"),
    REJECTED: c("Ditolak", "Rejected", "peach"),
  },
  resellerMode: {
    FEE: c("Bayar biaya aktivasi", "Paid activation", "volt"),
    MANUAL: c("Ditinjau admin", "Reviewed by admin", "fog"),
  },
  orderEvent: {
    ORDER_CREATED: c("Pesanan dibuat", "Order created", "fog"),
    ORDER_EXPIRED: c("Batas bayar terlewat", "Payment window expired", "fog"),
    PAYMENT_CHARGED: c("Tagihan pembayaran dibuat", "Payment charge created", "fog"),
    CHARGE_FAILED: c("Tagihan pembayaran gagal dibuat", "Payment charge failed", "peach"),
    PAYMENT_RECEIVED: c("Pembayaran diterima", "Payment received", "success"),
    PAYMENT_MISMATCH: c("Jumlah bayar tidak cocok", "Payment amount mismatch", "peach"),
    LATE_PAYMENT: c("Pembayaran masuk terlambat", "Late payment received", "peach"),
    LATE_PAYMENT_CREDITED: c(
      "Pembayaran terlambat masuk ke saldo",
      "Late payment credited to balance",
      "info",
    ),
    LEGACY_IMPORTED: c("Dipindah dari sistem lama", "Moved from the old system", "fog"),
    FRAUD_REVIEW_HOLD: c("Ditahan untuk diperiksa", "Held for review", "warning"),
    FULFILL_PENDING: c("Diproses supplier", "Supplier is processing", "info"),
    FULFILL_RETRY: c("Dicoba lagi", "Will be retried", "warning"),
    FULFILL_TIMEOUT_ALERT: c("Supplier belum menjawab", "Supplier has not answered", "warning"),
    FULFILL_LATE_SUCCESS: c(
      "Item terkirim setelah pesanan ditutup",
      "Delivered after the order was closed",
      "peach",
    ),
    AUTO_REFUND_BALANCE: c("Refund otomatis ke saldo", "Auto refund to balance", "info"),
    FRAUD_REVIEW: c("Ditahan untuk diperiksa", "Held for review", "warning"),
    HOLD_RELEASED: c("Tahanan dilepas", "Hold released", "success"),
    FULFILL_STARTED: c("Pengiriman dimulai", "Delivery started", "info"),
    FULFILL_SUCCESS: c("Pengiriman berhasil", "Delivery succeeded", "success"),
    FULFILL_FAILED: c("Pengiriman gagal", "Delivery failed", "peach"),
    MANUAL_QUEUED: c("Masuk antrean manual", "Moved to manual queue", "info"),
    MANUAL_TASK_UPDATED: c("Tugas manual diperbarui", "Manual task updated", "info"),
    MANUAL_ON_HOLD: c("Tugas manual ditahan", "Manual task on hold", "warning"),
    MANUAL_FAILED: c("Tugas manual gagal", "Manual task failed", "peach"),
    MANUAL_SUCCESS: c("Ditandai sukses manual", "Marked manual success", "success"),
    MANUAL_REFUND_BALANCE: c("Refund ke saldo", "Refunded to balance", "info"),
    MANUAL_REFUND_BANK: c("Refund lewat transfer", "Refunded by transfer", "info"),
  },
  manualStatus: {
    WAITING: c("Menunggu", "Waiting", "warning"),
    IN_PROGRESS: c("Dikerjakan", "In progress", "info", "", "", true),
    ON_HOLD: c("Ditahan", "On hold", "pink"),
    DONE: c("Selesai", "Done", "success"),
    FAILED: c("Gagal", "Failed", "peach"),
  },
  securityType: {
    LOGIN_FAILED: c(
      "Gagal masuk akun",
      "Failed sign-in",
      "warning",
      "Kata sandi atau kode salah di halaman masuk toko.",
      "Wrong password or code on the store sign-in page.",
    ),
    CMS_LOGIN_FAILED: c(
      "Gagal masuk CMS",
      "Failed CMS sign-in",
      "peach",
      "Seseorang mencoba masuk ke CMS dengan kata sandi yang salah.",
      "Someone tried to enter the CMS with a wrong password.",
    ),
    CMS_LOGIN: c(
      "Masuk CMS",
      "CMS sign-in",
      "info",
      "Tim berhasil masuk ke CMS. Bukan serangan.",
      "A team member signed in to the CMS. Not an attack.",
    ),
    TWO_FACTOR_FAILED: c(
      "Kode 2FA salah",
      "Wrong 2FA code",
      "orange",
      "Kata sandi benar tetapi kode aplikasi autentikator salah.",
      "The password was right but the authenticator code was wrong.",
    ),
    PIN_FAILED: c(
      "PIN saldo salah",
      "Wrong balance PIN",
      "warning",
      "PIN saat membayar dengan saldo salah.",
      "Wrong PIN while paying with balance.",
    ),
    PIN_LOCKED: c(
      "PIN saldo terkunci",
      "Balance PIN locked",
      "orange",
      "PIN salah berkali-kali, sehingga pembayaran dengan saldo dikunci sementara.",
      "Too many wrong PINs, so paying with balance is locked for a while.",
    ),
    CAPTCHA_FAILED: c(
      "Gagal cek robot",
      "Robot check failed",
      "fog",
      "Pemeriksaan anti-robot tidak lolos.",
      "The anti-robot check was not passed.",
    ),
    RATE_LIMITED: c(
      "Permintaan terlalu cepat",
      "Too many requests",
      "warning",
      "Satu alamat mengirim terlalu banyak permintaan dan ditahan sementara.",
      "One address sent too many requests and was slowed down.",
    ),
    BLACKLIST_BLOCKED: c(
      "Ditolak daftar hitam",
      "Blocked by blacklist",
      "pink",
      "Pesanan dari nomor, email, ID game, atau IP yang diblokir.",
      "An order from a blocked number, email, game ID or IP.",
    ),
    ORDER_TOKEN_INVALID: c(
      "Coba buka pesanan orang",
      "Order access denied",
      "orange",
      "Membuka pesanan tanpa tautan atau data yang benar.",
      "Opening an order without the right link or details.",
    ),
    WEBHOOK_REJECTED: c(
      "Notifikasi bayar palsu",
      "Forged payment notice",
      "peach",
      "Kabar pembayaran atau supplier dengan tanda tangan salah. Ditolak, pesanan tidak berubah.",
      "A payment or supplier notice with a wrong signature. Rejected, no order changed.",
    ),
    API_KEY_REJECTED: c(
      "Kunci API ditolak",
      "API key rejected",
      "orange",
      "Permintaan API reseller dengan kunci yang salah.",
      "A reseller API request with a wrong key.",
    ),
    WORKER_SECRET_REJECTED: c(
      "Akses tugas internal ditolak",
      "Internal job access denied",
      "peach",
      "Seseorang mencoba menjalankan tugas internal tanpa kunci.",
      "Someone tried to run an internal job without the key.",
    ),
    PROBE: c(
      "Pemindai celah",
      "Vulnerability scan",
      "warning",
      "Mencari berkas rahasia atau aplikasi lain yang tidak ada di situs ini.",
      "Looking for secret files or other apps that do not exist here.",
    ),
    INJECTION: c(
      "Percobaan injeksi",
      "Injection attempt",
      "peach",
      "Menyisipkan kode ke alamat halaman. Ditolak.",
      "Inserting code into the page address. Rejected.",
    ),
  },
  securityTarget: {
    "auth:cms": c("Halaman masuk CMS", "CMS sign-in page", "fog"),
    "auth:cms-2fa": c("Kode 2FA CMS", "CMS 2FA code", "fog"),
    "auth:2fa": c("Kode 2FA toko", "Store 2FA code", "fog"),
    "auth:sign-in": c("Halaman masuk toko", "Store sign-in page", "fog"),
    "auth:sign-in-otp": c("Masuk dengan kode", "Sign-in with code", "fog"),
    "auth:captcha": c("Cek robot", "Robot check", "fog"),
    "wallet-topup": c("Isi saldo", "Balance top-up", "fog"),
    "game-ids": c("ID game tersimpan", "Saved game IDs", "fog"),
    "reseller-apply": c("Pengajuan reseller", "Reseller application", "fog"),
    "account-check": c("Cek ID game", "Game ID check", "fog"),
    "internal:jobs": c("Tugas internal", "Internal jobs", "fog"),
    orders: c("Buat pesanan", "Order creation", "fog"),
    order: c("Halaman pesanan", "Order page", "fog"),
    refund: c("Pengajuan refund", "Refund request", "fog"),
    review: c("Ulasan", "Review", "fog"),
    "promo-check": c("Cek kode promo", "Promo code check", "fog"),
    search: c("Pencarian", "Search", "fog"),
    track: c("Lacak pesanan", "Track order", "fog"),
    "webhook:payment": c("Notifikasi pembayaran", "Payment notice", "fog"),
    "webhook:supplier": c("Notifikasi supplier", "Supplier notice", "fog"),
    "api:reseller": c("API reseller", "Reseller API", "fog"),
    auth: c("Halaman akun", "Account pages", "fog"),
  },
  severity: {
    INFO: c("Info", "Info", "info"),
    WARNING: c("Waspada", "Warning", "warning"),
    CRITICAL: c("Gawat", "Critical", "peach"),
  },
  period: {
    DAY: c("24 jam terakhir", "Last 24 hours", "fog"),
    WEEK: c("7 hari terakhir", "Last 7 days", "fog"),
    MONTH: c("30 hari terakhir", "Last 30 days", "fog"),
  },
  sealState: {
    VALID: c(
      "Asli",
      "Genuine",
      "success",
      "Isi baris cocok dengan segelnya.",
      "The row matches its seal.",
    ),
    PENDING: c(
      "Menunggu segel",
      "Not sealed yet",
      "warning",
      "Baris baru disegel dalam satu menit.",
      "New rows are sealed within a minute.",
    ),
    CHANGED: c(
      "Berubah",
      "Changed",
      "peach",
      "Isi baris tidak cocok dengan segelnya.",
      "The row does not match its seal.",
    ),
  },
  sealSource: {
    Order: c("Pesanan", "Orders", "fog"),
    Payment: c("Pembayaran lunas", "Paid payments", "fog"),
    OrderEvent: c("Jejak pesanan", "Order trail", "fog"),
    WalletEntry: c("Mutasi saldo", "Balance entries", "fog"),
    PointEntry: c("Mutasi poin", "Points entries", "fog"),
    AuditLog: c("Log audit", "Audit log", "fog"),
    User: c("Pelanggan", "Customer", "fog"),
    IntegrityCheck: c("Hasil pemeriksaan", "Check result", "fog"),
  },
  integrityIssue: {
    ROW_CHANGED: c(
      "Isi baris berubah",
      "Row changed",
      "peach",
      "Data yang sudah disegel diubah di luar aplikasi.",
      "Sealed data was changed outside the app.",
    ),
    ROW_DELETED: c(
      "Baris dihapus",
      "Row deleted",
      "peach",
      "Data yang sudah disegel tidak ada lagi.",
      "Sealed data no longer exists.",
    ),
    CHAIN_BROKEN: c(
      "Rantai segel rusak",
      "Seal chain broken",
      "peach",
      "Segel diubah, ditukar, atau dihapus.",
      "A seal was changed, swapped or removed.",
    ),
    CHAIN_CUT: c(
      "Segel terpotong",
      "Seals cut off",
      "peach",
      "Segel yang dicatat pemeriksaan sebelumnya hilang.",
      "Seals noted by an earlier check are gone.",
    ),
    STATUS_MISMATCH: c(
      "Status tanpa jejak",
      "Status without trail",
      "orange",
      "Status pesanan berbeda dari catatan terakhir di jejaknya.",
      "The order status differs from the last entry in its trail.",
    ),
    PAID_WITHOUT_PAYMENT: c(
      "Lunas tanpa pembayaran",
      "Paid without payment",
      "orange",
      "Pesanan dianggap lunas tetapi tidak ada pembayaran yang diterima.",
      "The order counts as paid but no payment was received.",
    ),
    WALLET_MISMATCH: c(
      "Saldo tidak cocok",
      "Balance mismatch",
      "orange",
      "Saldo pelanggan berbeda dari jumlah mutasinya.",
      "The customer balance differs from the sum of its entries.",
    ),
    POINTS_MISMATCH: c(
      "Poin tidak cocok",
      "Points mismatch",
      "orange",
      "Poin pelanggan berbeda dari jumlah mutasinya.",
      "The customer points differ from the sum of their entries.",
    ),
  },
  integrityResult: {
    ok: c("Utuh", "Intact", "success"),
    broken: c("Ada perbedaan", "Differences found", "peach"),
  },
  trailActor: {
    user: c("Pembeli", "Buyer", "fog"),
    buyer: c("Pembeli tamu", "Guest buyer", "fog"),
    cms: c("Tim CMS", "CMS team", "fog"),
    webhook: c("Gateway pembayaran", "Payment gateway", "fog"),
    gateway: c("Gateway pembayaran", "Payment gateway", "fog"),
    wallet: c("Saldo", "Balance", "fog"),
    supplier: c("Supplier", "Supplier", "fog"),
    callback: c("Supplier", "Supplier", "fog"),
    reseller: c("API reseller", "Reseller API", "fog"),
    job: c("Otomatis", "Automatic", "fog"),
    system: c("Otomatis", "Automatic", "fog"),
  },
  pageKind: {
    HOME: c("Beranda", "Home", "fog"),
    PRODUCT: c("Halaman produk", "Product page", "fog"),
    CATALOG: c("Daftar game & promo", "Games & promos", "fog"),
    ORDER: c("Halaman pesanan", "Order page", "fog"),
    TRACK: c("Lacak pesanan", "Track order", "fog"),
    ACCOUNT: c("Akun", "Account", "fog"),
    AUTH: c("Masuk & daftar", "Sign in & sign up", "fog"),
    CONTENT: c("Artikel & bantuan", "Articles & help", "fog"),
  },
  device: {
    MOBILE: c("HP", "Phone", "fog"),
    TABLET: c("Tablet", "Tablet", "fog"),
    DESKTOP: c("Komputer", "Computer", "fog"),
  },
} as const satisfies Record<string, Record<string, Entry>>;

export type CodeDomain = keyof typeof CODES;

/** Entri kode; kode tak dikenal → label netral "—" (tidak pernah menampilkan kode mentah). */
export function codeEntry(domain: CodeDomain, code: string): Entry {
  const table = CODES[domain] as Record<string, Entry>;
  return table[code] ?? c("—", "—", "fog");
}

export function codeLabel(domain: CodeDomain, code: string, locale: Locale): string {
  return codeEntry(domain, code).label[contentLocale(locale)];
}

/** Sasaran serangan: nama layanan, atau alamat apa adanya bila yang dituju sebuah halaman. */
export function securityTarget(path: string, locale: Locale): string {
  if (path.startsWith("/")) return path;
  const table = CODES.securityTarget as Record<string, Entry>;
  const key = [path, path.split(":").slice(0, 2).join(":"), path.split(":")[0]!].find(
    (k) => k in table,
  );
  return key ? table[key]!.label[contentLocale(locale)] : path;
}

export function codeOptions(
  domain: CodeDomain,
  locale: Locale,
): { value: string; label: string; tone: CodeTone }[] {
  return Object.entries(CODES[domain] as Record<string, Entry>).map(([value, e]) => ({
    value,
    label: e.label[contentLocale(locale)],
    tone: e.tone,
  }));
}
