import type { Locale } from "./config";

/**
 * Registry field CMS — 09 §2.5. Setiap `<FormField field="model.field">` dan kolom ListPage
 * WAJIB punya entri di sini: label + teks bantuan fungsional ID/EN. Nama teknis
 * (`model.field`) hanya muncul di tooltip, tidak pernah sebagai label.
 * Field bilingual memakai satu kunci (mis. `game.name` untuk nameId + nameEn).
 */
type Entry = { label: Record<Locale, string>; help: Record<Locale, string> };

const f = (idLabel: string, idHelp: string, enLabel: string, enHelp: string): Entry => ({
  label: { id: idLabel, en: enLabel },
  help: { id: idHelp, en: enHelp },
});

export const FIELDS = {
  // Kategori
  "category.name": f(
    "Nama",
    "Nama tab kategori di beranda.",
    "Name",
    "Category tab name on the home page.",
  ),
  "category.slug": f(
    "Slug",
    "Pengenal di URL dan sistem. Huruf kecil dan tanda hubung.",
    "Slug",
    "Identifier for URLs and the system. Lowercase and hyphens.",
  ),
  "category.sortOrder": f(
    "Urutan",
    "Angka kecil tampil lebih dulu.",
    "Order",
    "Smaller numbers appear first.",
  ),
  "category.active": f(
    "Aktif",
    "Kategori nonaktif tidak tampil di toko.",
    "Active",
    "Inactive categories are hidden from the store.",
  ),
  "category.gameCount": f(
    "Jumlah game",
    "Game yang memakai kategori ini.",
    "Games",
    "Games in this category.",
  ),

  // Game
  "game.name": f("Nama game", "Nama yang tampil di toko.", "Game name", "Name shown in the store."),
  "game.slug": f(
    "Slug",
    "Dipakai di alamat halaman produk: /topup/slug.",
    "Slug",
    "Used in the product page address: /topup/slug.",
  ),
  "game.publisher": f(
    "Publisher",
    "Tampil kecil di bawah nama game.",
    "Publisher",
    "Shown small under the game name.",
  ),
  "game.categoryId": f(
    "Kategori",
    "Tab tempat game tampil di beranda.",
    "Category",
    "The home tab this game appears in.",
  ),
  "game.accountSchemaId": f(
    "Skema input akun",
    "Data akun yang diminta di checkout.",
    "Account input schema",
    "Account data asked for at checkout.",
  ),
  "game.deliveryType": f(
    "Pengiriman",
    "Otomatis lewat supplier, atau diproses manual oleh tim.",
    "Delivery",
    "Automatic via supplier, or processed manually by the team.",
  ),
  "game.supportsIdCheck": f(
    "Cek ID",
    "Tampilkan tombol cek nickname sebelum bayar.",
    "ID check",
    "Show a nickname check button before payment.",
  ),
  "game.region": f(
    "Region",
    "Label kecil di sampul, mis. ID atau Global.",
    "Region",
    "Small label on the cover, e.g. ID or Global.",
  ),
  "game.initials": f(
    "Inisial sampul",
    "Maks 3 huruf, tampil bila belum ada sampul. Kosongkan untuk otomatis.",
    "Cover initials",
    "Up to 3 letters, shown until a cover is uploaded. Leave empty for automatic.",
  ),
  "game.terms": f(
    "Syarat & ketentuan",
    "Tab S&K di halaman produk.",
    "Terms & conditions",
    "Terms tab on the product page.",
  ),
  "game.howTo": f(
    "Cara top up",
    "Langkah singkat untuk pembeli.",
    "How to top up",
    "Short steps for buyers.",
  ),
  "game.status": f(
    "Status",
    "Hanya game Aktif yang tampil di toko.",
    "Status",
    "Only Active games appear in the store.",
  ),
  "game.sortOrder": f(
    "Urutan",
    "Angka kecil tampil lebih dulu di grid.",
    "Order",
    "Smaller numbers appear first in the grid.",
  ),
  "game.cover": f("Sampul", "Rasio 3:4, mis. 600×800 px.", "Cover", "3:4 ratio, e.g. 600×800 px."),
  "game.icon": f("Ikon", "Persegi, mis. 256×256 px.", "Icon", "Square, e.g. 256×256 px."),
  "game.skuCount": f(
    "Jumlah SKU",
    "SKU yang terdaftar untuk game ini.",
    "SKUs",
    "SKUs registered for this game.",
  ),

  // Grup SKU
  "skuGroup.name": f(
    "Nama grup",
    "Judul kelompok nominal di halaman produk.",
    "Group name",
    "Item group title on the product page.",
  ),
  "skuGroup.gameId": f("Game", "Game pemilik grup.", "Game", "The game this group belongs to."),
  "skuGroup.sortOrder": f(
    "Urutan",
    "Angka kecil tampil lebih dulu.",
    "Order",
    "Smaller numbers appear first.",
  ),
  "skuGroup.skuCount": f("Jumlah SKU", "SKU di grup ini.", "SKUs", "SKUs in this group."),

  // SKU
  "sku.code": f(
    "Kode SKU",
    "Kode unik internal, huruf besar. Contoh: AL-DM-86.",
    "SKU code",
    "Unique internal code, uppercase. Example: AL-DM-86.",
  ),
  "sku.gameId": f(
    "Game",
    "Game tempat nominal ini dijual.",
    "Game",
    "The game this item is sold under.",
  ),
  "sku.groupId": f(
    "Grup",
    "Kelompok nominal di halaman produk.",
    "Group",
    "Item group on the product page.",
  ),
  "sku.name": f(
    "Nama item",
    "Tampil di kartu nominal, mis. 86 Diamond.",
    "Item name",
    "Shown on the item card, e.g. 86 Diamonds.",
  ),
  "sku.baseQty": f(
    "Jumlah",
    "Jumlah utama yang diterima pembeli.",
    "Amount",
    "Main amount the buyer receives.",
  ),
  "sku.bonusQty": f(
    "Bonus",
    "Jumlah bonus di luar jumlah utama.",
    "Bonus",
    "Bonus amount on top of the main amount.",
  ),
  "sku.deliveryType": f(
    "Pengiriman",
    "Otomatis lewat supplier, atau manual.",
    "Delivery",
    "Automatic via supplier, or manual.",
  ),
  "sku.bestSeller": f(
    "Terlaris",
    "Tandai sebagai terlaris di beranda dan kartu.",
    "Best seller",
    "Mark as best seller on the home page and card.",
  ),
  "sku.active": f(
    "Aktif",
    "SKU nonaktif tidak bisa dibeli.",
    "Active",
    "Inactive SKUs cannot be bought.",
  ),
  "sku.pricingMode": f(
    "Mode harga",
    "Manual: isi harga sendiri. Markup: dihitung dari modal.",
    "Pricing mode",
    "Manual: enter prices yourself. Markup: calculated from cost.",
  ),
  "sku.roundTo": f(
    "Pembulatan",
    "Harga markup dibulatkan ke atas ke kelipatan ini.",
    "Rounding",
    "Markup prices round up to this multiple.",
  ),
  "sku.sortOrder": f(
    "Urutan",
    "Angka kecil tampil lebih dulu.",
    "Order",
    "Smaller numbers appear first.",
  ),
  "sku.supplierId": f(
    "Supplier utama",
    "Supplier yang pertama dipakai untuk mengirim.",
    "Primary supplier",
    "Supplier tried first for delivery.",
  ),
  "sku.supplierCode": f(
    "Kode di supplier",
    "Kode produk di sistem supplier.",
    "Supplier code",
    "Product code in the supplier's system.",
  ),
  "sku.costPrice": f(
    "Harga modal",
    "Harga beli dari supplier utama. Dasar guard rugi.",
    "Cost price",
    "Purchase price from the primary supplier. Basis of the loss guard.",
  ),
  "sku.pricePublic": f(
    "Harga publik",
    "Harga untuk pengunjung tanpa akun.",
    "Public price",
    "Price for visitors without an account.",
  ),
  "sku.inactiveReason": f(
    "Alasan nonaktif",
    "Diisi sistem bila SKU dinonaktifkan otomatis.",
    "Inactive reason",
    "Set by the system when a SKU is deactivated automatically.",
  ),

  // Skema input akun
  "accountSchema.name": f(
    "Nama skema",
    "Nama untuk dipilih di form game, mis. User ID + Zone ID.",
    "Schema name",
    "Name to pick in the game form, e.g. User ID + Zone ID.",
  ),
  "accountSchema.fields": f(
    "Field",
    "Data yang diminta dari pembeli.",
    "Fields",
    "Data asked from the buyer.",
  ),
  "accountSchema.fieldCount": f(
    "Jumlah field",
    "Banyaknya isian di checkout.",
    "Fields",
    "Number of inputs at checkout.",
  ),
  "accountSchema.gameCount": f(
    "Dipakai game",
    "Game yang memakai skema ini.",
    "Used by games",
    "Games using this schema.",
  ),
  "accountField.key": f(
    "Kunci",
    "Nama data di sistem, mis. userId.",
    "Key",
    "Data name in the system, e.g. userId.",
  ),
  "accountField.label": f("Label", "Label yang dilihat pembeli.", "Label", "Label the buyer sees."),
  "accountField.type": f("Tipe", "Teks, angka, atau pilihan.", "Type", "Text, number, or choice."),
  "accountField.regex": f(
    "Pola validasi",
    "Opsional. Contoh: ^\\d{6,12}$ untuk 6–12 digit.",
    "Validation pattern",
    "Optional. Example: ^\\d{6,12}$ for 6–12 digits.",
  ),
  "accountField.placeholder": f(
    "Contoh isian",
    "Teks samar di dalam field.",
    "Placeholder",
    "Faint text inside the field.",
  ),
  "accountField.options": f(
    "Opsi",
    "Untuk tipe pilihan, pisahkan dengan koma.",
    "Options",
    "For choice type, separate with commas.",
  ),

  // Banner
  "banner.tag": f(
    "Label kecil",
    "Label peach di atas judul, mis. Promo minggu ini.",
    "Small label",
    "Peach label above the title, e.g. This week's deal.",
  ),
  "banner.title": f(
    "Judul (sebelum aksen)",
    "Bagian judul sebelum kata hijau.",
    "Title (before accent)",
    "Title part before the green word.",
  ),
  "banner.accent": f(
    "Kata aksen",
    "Satu frasa yang tampil hijau.",
    "Accent word",
    "One phrase shown in green.",
  ),
  "banner.after": f(
    "Judul (sesudah aksen)",
    "Bagian judul sesudah kata hijau.",
    "Title (after accent)",
    "Title part after the green word.",
  ),
  "banner.cta": f("Teks tombol", "Mis. Top up sekarang.", "Button text", "E.g. Top up now."),
  "banner.href": f(
    "Tujuan tombol",
    "Path di toko tanpa bahasa, mis. /topup/arena-legends.",
    "Button target",
    "Store path without language, e.g. /topup/arena-legends.",
  ),
  "banner.big": f(
    "Angka besar",
    "Maks 8 karakter, mis. -20% atau 2×.",
    "Large figure",
    "Up to 8 characters, e.g. -20% or 2×.",
  ),
  "banner.status": f(
    "Status",
    "Hanya banner Aktif yang tayang.",
    "Status",
    "Only Active banners are shown.",
  ),
  "banner.startsAt": f(
    "Mulai tayang",
    "Kosongkan untuk tayang segera.",
    "Starts",
    "Leave empty to show right away.",
  ),
  "banner.endsAt": f(
    "Selesai tayang",
    "Kosongkan untuk tanpa batas.",
    "Ends",
    "Leave empty for no end.",
  ),
  "banner.sortOrder": f(
    "Urutan",
    "Angka kecil tampil lebih dulu.",
    "Order",
    "Smaller numbers appear first.",
  ),
  "banner.image": f(
    "Gambar latar",
    "Rasio 16:6, mis. 1600×600 px.",
    "Background image",
    "16:6 ratio, e.g. 1600×600 px.",
  ),

  // Pengguna CMS
  "cmsUser.name": f(
    "Nama",
    "Nama yang tampil di CMS dan log audit.",
    "Name",
    "Name shown in the CMS and the audit log.",
  ),
  "cmsUser.email": f(
    "Email",
    "Email akun yang diundang. Orang ini masuk CMS dengan akun beremail ini (terverifikasi). Tidak bisa diubah setelah dibuat.",
    "Email",
    "Email of the invited account. This person signs in to the CMS with a verified account using this email. Cannot be changed later.",
  ),
  "cmsUser.role": f(
    "Peran",
    "Menentukan menu dan tindakan yang boleh dipakai.",
    "Role",
    "Decides which menus and actions are allowed.",
  ),
  "cmsUser.active": f(
    "Aktif",
    "Pengguna nonaktif tidak bisa membuka CMS. Riwayatnya tetap tersimpan.",
    "Active",
    "Inactive users cannot open the CMS. Their history is kept.",
  ),
  "cmsUser.account": f(
    "Akun",
    "Terhubung setelah orang ini masuk CMS pertama kali.",
    "Account",
    "Linked after this person first signs in to the CMS.",
  ),
  "cmsUser.twoFactor": f(
    "2FA",
    "Verifikasi 2 langkah wajib untuk semua pengguna CMS.",
    "2FA",
    "Two-step verification is required for every CMS user.",
  ),

  // Audit
  "audit.createdAt": f("Waktu", "Waktu perubahan (WIB).", "Time", "Time of change (WIB)."),
  "audit.actorName": f(
    "Pelaku",
    "Pengguna CMS yang melakukan perubahan.",
    "Actor",
    "CMS user who made the change.",
  ),
  "audit.action": f("Aksi", "Jenis perubahan.", "Action", "Kind of change."),
  "audit.entity": f("Objek", "Jenis data yang berubah.", "Object", "Kind of data changed."),
  "audit.entityId": f(
    "ID objek",
    "Pengenal data yang berubah.",
    "Object ID",
    "Identifier of the changed data.",
  ),
  "audit.reason": f(
    "Alasan",
    "Alasan yang dicatat, bila ada.",
    "Reason",
    "Recorded reason, if any.",
  ),

  // Metode bayar
  "paymentMethod.code": f(
    "Kode",
    "Kode unik metode, huruf besar. Contoh: QRIS, BCA_VA.",
    "Code",
    "Unique method code, uppercase. Example: QRIS, BCA_VA.",
  ),
  "paymentMethod.name": f(
    "Nama tampilan",
    "Nama metode yang dilihat pembeli di checkout.",
    "Display name",
    "Method name shown to buyers at checkout.",
  ),
  "paymentMethod.group": f(
    "Grup",
    "Kelompok metode bayar di checkout.",
    "Group",
    "Payment group at checkout.",
  ),
  "paymentMethod.gateway": f(
    "Gateway",
    "Adapter gateway yang memproses tagihan.",
    "Gateway",
    "Gateway adapter handling charges.",
  ),
  "paymentMethod.feeFlat": f(
    "Biaya tetap",
    "Tambahan biaya tetap dalam Rupiah.",
    "Flat fee",
    "Fixed fee in Rupiah.",
  ),
  "paymentMethod.feeBp": f(
    "Biaya % (bp)",
    "Basis poin: 100 = 1%, 70 = 0,7%.",
    "Fee % (bp)",
    "Basis points: 100 = 1%, 70 = 0.7%.",
  ),
  "paymentMethod.feePaidBy": f(
    "Penanggung biaya",
    "Apakah biaya ditambahkan ke tagihan pembeli atau ditanggung toko.",
    "Fee paid by",
    "Whether the fee is added to the buyer total or absorbed by the store.",
  ),
  "paymentMethod.minAmount": f(
    "Minimal",
    "Total tagihan minimum yang diizinkan.",
    "Minimum",
    "Minimum allowed order total.",
  ),
  "paymentMethod.maxAmount": f(
    "Maksimal",
    "Total tagihan maksimum (0 = tanpa batas).",
    "Maximum",
    "Maximum allowed order total (0 = no limit).",
  ),
  "paymentMethod.expiryMinutes": f(
    "Kedaluwarsa (mnt)",
    "Batas waktu pembayaran dalam menit.",
    "Expiry (min)",
    "Payment deadline in minutes.",
  ),
  "paymentMethod.sortOrder": f(
    "Urutan",
    "Angka kecil tampil lebih dulu.",
    "Order",
    "Smaller numbers appear first.",
  ),
  "paymentMethod.active": f(
    "Aktif",
    "Metode nonaktif tidak tampil di checkout.",
    "Active",
    "Inactive methods are hidden at checkout.",
  ),

  // Pesanan
  "order.invoice": f("Invoice", "Nomor unik tagihan pesanan.", "Invoice", "Unique order invoice."),
  "order.createdAt": f("Waktu", "Waktu pesanan dibuat.", "Time", "Order creation time."),
  "order.product": f("Produk", "Game dan SKU yang dibeli.", "Product", "Game and SKU purchased."),
  "order.phone": f("Pembeli", "Nomor WhatsApp pembeli.", "Buyer", "Buyer WhatsApp number."),
  "order.method": f(
    "Metode",
    "Metode pembayaran yang dipilih.",
    "Method",
    "Selected payment method.",
  ),
  "order.status": f("Status", "Status pesanan saat ini.", "Status", "Current order status."),
  "order.total": f(
    "Total",
    "Total tagihan termasuk biaya.",
    "Total",
    "Total amount including fee.",
  ),
  "order.subtotal": f(
    "Subtotal",
    "Harga item terkunci saat order dibuat.",
    "Subtotal",
    "Item price locked at creation.",
  ),
  "order.fee": f("Biaya", "Biaya metode pembayaran.", "Fee", "Payment method fee."),
  "order.email": f("Email", "Email pembeli (opsional).", "Email", "Buyer email (optional)."),
  "order.account": f(
    "Akun tujuan",
    "Data akun game yang diisi pembeli.",
    "Target account",
    "Game account data entered.",
  ),
  "order.expiresAt": f("Kedaluwarsa", "Batas waktu pembayaran.", "Expires at", "Payment deadline."),
} as const satisfies Record<string, Entry>;

export type FieldKey = keyof typeof FIELDS;

export function fieldLabel(key: FieldKey, locale: Locale): string {
  return FIELDS[key].label[locale];
}

export function fieldHelp(key: FieldKey, locale: Locale): string {
  return FIELDS[key].help[locale];
}
