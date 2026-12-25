import { contentLocale, type ContentLocale, type Locale } from "./config";

/**
 * Registry kode — 09 §6. Setiap enum yang tampil di UI lewat sini: label + bantuan ID/EN +
 * nada warna (09 §3). Nama teknis hanya di tooltip.
 *  volt = aktif/sukses · peach = bahaya/gagal · bone = menunggu/proses (pulse = titik berdenyut)
 *  fog = netral/arsip
 * Status admin (D-044): success = hijau (selesai), warning = kuning (menunggu/perlu perhatian),
 *  info = biru (sedang diproses), peach = merah (gagal), fog = abu (netral), volt = ungu (aksen).
 */
export type CodeTone = "volt" | "peach" | "bone" | "fog" | "success" | "warning" | "info";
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
    PUBLIC: c("Publik", "Public", "fog", "Pengunjung tanpa akun.", "Visitors without an account."),
    MEMBER: c("Member", "Member", "fog", "Pengguna terdaftar.", "Registered users."),
    RESELLER: c("Reseller", "Reseller", "fog", "Reseller terverifikasi.", "Verified resellers."),
  },
  pricingMode: {
    MANUAL: c("Manual", "Manual", "fog", "Harga diisi sendiri.", "Prices entered by hand."),
    MARKUP: c(
      "Markup",
      "Markup",
      "fog",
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
      "bone",
      "Pesanan, katalog, promo.",
      "Orders, catalog, promotions.",
    ),
    CS: c("CS", "Support", "bone", "Pesanan & refund ke saldo.", "Orders & refunds to balance."),
    FINANCE: c("Finance", "Finance", "bone", "Laporan, refund, audit.", "Reports, refunds, audit."),
    CONTENT: c(
      "Konten",
      "Content",
      "bone",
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
    number: c("Angka", "Number", "fog"),
    select: c("Pilihan", "Choice", "fog"),
  },
  auditAction: {
    create: c("Dibuat", "Created", "success"),
    update: c("Diubah", "Updated", "info"),
    activate: c("Diaktifkan", "Activated", "success"),
    deactivate: c("Dinonaktifkan", "Deactivated", "fog"),
    costChange: c("Modal berubah", "Cost changed", "bone"),
    retry: c("Proses ulang", "Retried", "bone"),
    switch_supplier: c("Ganti supplier", "Switched supplier", "bone"),
    manual_success: c("Sukses manual", "Marked manual success", "success"),
    manual_update: c("Antrean manual diubah", "Manual task updated", "bone"),
    resolve_alert: c("Alert diselesaikan", "Alert resolved", "success"),
    sync_prices: c("Sinkron supplier", "Supplier synced", "bone"),
    loss_guard: c("Guard rugi", "Loss guard", "peach"),
    wallet_adjust_request: c("Ajukan penyesuaian", "Adjustment requested", "bone"),
    wallet_adjust_approve: c("Setujui penyesuaian", "Adjustment approved", "success"),
    wallet_adjust_reject: c("Tolak penyesuaian", "Adjustment rejected", "peach"),
    refund_balance: c("Refund ke saldo", "Refunded to balance", "bone"),
    refund_manual: c("Refund manual", "Manual refund", "bone"),
    reseller_approve: c("Setujui reseller", "Reseller approved", "success"),
    reseller_reject: c("Tolak reseller", "Reseller rejected", "peach"),
    release_hold: c("Lepas tahanan", "Hold released", "success"),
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
  },
  notificationChannel: {
    WHATSAPP: c("WhatsApp", "WhatsApp", "volt"),
    EMAIL: c("Email", "Email", "bone"),
    IN_APP: c("In-App", "In-App", "fog"),
  },
  notificationEvent: {
    ORDER_CREATED: c("Pesanan dibuat", "Order created", "info"),
    PAYMENT_RECEIVED: c("Pembayaran diterima", "Payment received", "success"),
    ORDER_SUCCESS: c("Pesanan sukses", "Order completed", "success"),
    ORDER_FAILED: c("Pesanan gagal", "Order failed", "peach"),
    MANUAL_UPDATE: c("Update antrean manual", "Manual queue update", "info"),
    PAYMENT_REMINDER: c("Pengingat kedaluwarsa", "Payment reminder", "warning"),
    WALLET_MOVEMENT: c("Mutasi saldo", "Wallet movement", "fog"),
  },
  notificationStatus: {
    QUEUED: c("Antrean", "Queued", "warning"),
    SENT: c("Terkirim", "Sent", "success"),
    NOT_CONFIGURED: c("Belum dikonfigurasi", "Not configured", "peach"),
    FAILED: c("Gagal", "Failed", "peach"),
    SKIPPED: c("Dilewati", "Skipped", "fog"),
  },
  reviewHidden: {
    no: c("Tampil", "Visible", "success"),
    yes: c("Disembunyikan", "Hidden", "peach"),
  },
  orderStatus: {
    AWAITING_PAYMENT: c("Menunggu bayar", "Awaiting payment", "warning", "", "", true),
    PAID: c("Dibayar", "Paid", "info"),
    PROCESSING: c("Diproses", "Processing", "info", "", "", true),
    MANUAL_QUEUE: c("Antrean manual", "Manual queue", "warning"),
    ON_HOLD: c("Ditahan (verifikasi)", "On hold", "warning"),
    SUCCESS: c("Selesai", "Completed", "success"),
    FAILED: c("Gagal", "Failed", "peach"),
    REFUNDED: c("Dikembalikan", "Refunded", "volt"),
    EXPIRED: c("Kedaluwarsa", "Expired", "fog"),
    CANCELLED: c("Dibatalkan", "Cancelled", "fog"),
  },
  paymentStatus: {
    PENDING: c("Menunggu", "Pending", "warning", "", "", true),
    PAID: c("Dibayar", "Paid", "success"),
    EXPIRED: c("Kedaluwarsa", "Expired", "fog"),
    FAILED: c("Gagal", "Failed", "peach"),
  },
  paymentGroup: {
    BALANCE: c("Saldo Maple", "Maple Balance", "volt"),
    QRIS: c("QRIS", "QRIS", "fog"),
    EWALLET: c("E-Wallet", "E-Wallet", "fog"),
    VA: c("Virtual Account", "Virtual Account", "fog"),
    RETAIL: c("Gerai retail", "Retail store", "fog"),
  },
  feePaidBy: {
    BUYER: c("Pembeli", "Buyer", "fog"),
    STORE: c("Toko", "Store", "volt"),
  },
  fulfillmentStatus: {
    QUEUED: c("Antrean", "Queued", "warning"),
    SENT: c("Dikirim (menunggu)", "Sent (pending)", "info", "", "", true),
    SUCCESS: c("Sukses", "Success", "success"),
    RETRYING: c("Coba ulang", "Retrying", "warning", "", "", true),
    FAILED: c("Gagal", "Failed", "peach"),
  },
  promoType: {
    PERCENT: c("Persentase", "Percentage", "volt"),
    FLAT: c("Nominal tetap", "Flat amount", "bone"),
  },
  announcementTone: {
    volt: c("Hijau (info utama)", "Green (highlight)", "volt"),
    peach: c("Peach (peringatan)", "Peach (alert)", "peach"),
    fog: c("Netral", "Neutral", "fog"),
  },
  blacklistKind: {
    PHONE: c("Nomor WhatsApp", "Phone number", "peach"),
    EMAIL: c("Alamat email", "Email address", "peach"),
    GAME_ID: c("ID akun game", "Game ID", "peach"),
    IP: c("Alamat IP", "IP address", "peach"),
  },
  reconCategory: {
    MATCHED: c("Cocok", "Matched", "success"),
    PAID_WITHOUT_ORDER: c("Dibayar tanpa order", "Paid without order", "peach"),
    ORDER_SUCCESS_NO_SUPPLIER: c(
      "Order sukses tanpa supplier",
      "Order succeeded without supplier",
      "peach",
    ),
    AMOUNT_MISMATCH: c("Nominal / status selisih", "Amount or hold mismatch", "peach"),
    SUPPLIER_SUCCESS_ORDER_FAILED: c(
      "Supplier sukses tapi order gagal",
      "Supplier succeeded, order failed",
      "peach",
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
  manualStatus: {
    WAITING: c("Menunggu", "Waiting", "warning"),
    IN_PROGRESS: c("Dikerjakan", "In progress", "info", "", "", true),
    ON_HOLD: c("Ditahan", "On hold", "warning"),
    DONE: c("Selesai", "Done", "success"),
    FAILED: c("Gagal", "Failed", "peach"),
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
