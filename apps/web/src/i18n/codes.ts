import type { Locale } from "./config";

/**
 * Registry kode — 09 §6. Setiap enum yang tampil di UI lewat sini: label + bantuan ID/EN +
 * nada warna (09 §3). Nama teknis hanya di tooltip.
 *  volt = aktif/sukses · peach = bahaya/gagal · bone = menunggu/proses (pulse = titik berdenyut)
 *  fog = netral/arsip
 */
export type CodeTone = "volt" | "peach" | "bone" | "fog";
type Entry = {
  label: Record<Locale, string>;
  help: Record<Locale, string>;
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
    DRAFT: c("Draft", "Draft", "fog", "Belum tampil di toko.", "Not shown in the store yet."),
    ACTIVE: c("Aktif", "Active", "volt", "Tampil di toko.", "Shown in the store."),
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
    yes: c("Aktif", "Active", "volt"),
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
      "volt",
      "Sudah masuk dengan akun email ini.",
      "Has signed in with this email account.",
    ),
    INVITED: c(
      "Menunggu",
      "Pending",
      "bone",
      "Diundang, belum masuk ke CMS.",
      "Invited, has not signed in to the CMS yet.",
      true,
    ),
  },
  twoFa: {
    on: c("Aktif", "On", "volt", "Verifikasi 2 langkah aktif.", "Two-step verification is on."),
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
    create: c("Dibuat", "Created", "volt"),
    update: c("Diubah", "Updated", "bone"),
    activate: c("Diaktifkan", "Activated", "volt"),
    deactivate: c("Dinonaktifkan", "Deactivated", "fog"),
    costChange: c("Modal berubah", "Cost changed", "bone"),
  },
  auditEntity: {
    Category: c("Kategori", "Category", "fog"),
    Game: c("Game", "Game", "fog"),
    SkuGroup: c("Grup SKU", "SKU group", "fog"),
    Sku: c("SKU", "SKU", "fog"),
    AccountSchema: c("Skema input akun", "Account schema", "fog"),
    Banner: c("Banner", "Banner", "fog"),
    CmsUser: c("Pengguna CMS", "CMS user", "fog"),
    PaymentMethod: c("Metode bayar", "Payment method", "fog"),
    Order: c("Pesanan", "Order", "fog"),
  },
  orderStatus: {
    AWAITING_PAYMENT: c("Menunggu bayar", "Awaiting payment", "bone", "", "", true),
    PAID: c("Dibayar", "Paid", "bone"),
    PROCESSING: c("Diproses", "Processing", "bone", "", "", true),
    MANUAL_QUEUE: c("Antrean manual", "Manual queue", "bone"),
    ON_HOLD: c("Ditahan (verifikasi)", "On hold", "peach"),
    SUCCESS: c("Selesai", "Completed", "volt"),
    FAILED: c("Gagal", "Failed", "peach"),
    REFUNDED: c("Dikembalikan", "Refunded", "fog"),
    EXPIRED: c("Kedaluwarsa", "Expired", "fog"),
    CANCELLED: c("Dibatalkan", "Cancelled", "fog"),
  },
  paymentStatus: {
    PENDING: c("Menunggu", "Pending", "bone", "", "", true),
    PAID: c("Dibayar", "Paid", "volt"),
    EXPIRED: c("Kedaluwarsa", "Expired", "fog"),
    FAILED: c("Gagal", "Failed", "peach"),
  },
  paymentGroup: {
    QRIS: c("QRIS", "QRIS", "fog"),
    EWALLET: c("E-Wallet", "E-Wallet", "fog"),
    VA: c("Virtual Account", "Virtual Account", "fog"),
    RETAIL: c("Gerai retail", "Retail store", "fog"),
  },
  feePaidBy: {
    BUYER: c("Pembeli", "Buyer", "fog"),
    STORE: c("Toko", "Store", "volt"),
  },
} as const satisfies Record<string, Record<string, Entry>>;

export type CodeDomain = keyof typeof CODES;

/** Entri kode; kode tak dikenal → label netral "—" (tidak pernah menampilkan kode mentah). */
export function codeEntry(domain: CodeDomain, code: string): Entry {
  const table = CODES[domain] as Record<string, Entry>;
  return table[code] ?? c("—", "—", "fog");
}

export function codeLabel(domain: CodeDomain, code: string, locale: Locale): string {
  return codeEntry(domain, code).label[locale];
}

export function codeOptions(
  domain: CodeDomain,
  locale: Locale,
): { value: string; label: string }[] {
  return Object.entries(CODES[domain] as Record<string, Entry>).map(([value, e]) => ({
    value,
    label: e.label[locale],
  }));
}
