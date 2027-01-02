import { contentLocale, type ContentLocale, type Locale } from "./config";

/**
 * Registry field CMS — 09 §2.5. Setiap `<FormField field="model.field">` dan kolom ListPage
 * WAJIB punya entri di sini: label + teks bantuan fungsional ID/EN. Nama teknis
 * (`model.field`) hanya muncul di tooltip, tidak pernah sebagai label.
 * Field bilingual memakai satu kunci (mis. `game.name` untuk nameId + nameEn).
 */
type Entry = { label: Record<ContentLocale, string>; help: Record<ContentLocale, string> };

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
  "category.pointRateBp": f(
    "Rate poin (basis poin)",
    "100 = 1% dari total pesanan menjadi poin saat sukses.",
    "Points rate (bps)",
    "100 = 1% of order total earned as points on completion.",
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
  "game.loginViaWhatsapp": f(
    "Data login lewat WhatsApp",
    "Untuk game yang butuh login akun. Setelah bayar, pembeli diarahkan mengirim data login ke WhatsApp CS. Pesanan selalu masuk antrean manual.",
    "Login details via WhatsApp",
    "For games that need an account login. After payment, buyers are sent to the support WhatsApp to share login details. Orders always go to the manual queue.",
  ),
  "game.region": f(
    "Region",
    "Kode negara 2 huruf (ID, MY, SG, PH, …) agar tampil dengan bendera, atau Global.",
    "Region",
    "2-letter country code (ID, MY, SG, PH, …) to show a flag, or Global.",
  ),
  "game.initials": f(
    "Inisial sampul",
    "Maks 3 huruf, tampil bila belum ada sampul. Kosongkan untuk otomatis.",
    "Cover initials",
    "Up to 3 letters, shown until a cover is uploaded. Leave empty for automatic.",
  ),
  "game.terms": f(
    "Syarat & ketentuan",
    "Tab S&K di halaman produk. Tulis aturan refund dan hal yang wajib diketahui pembeli. Enter = baris baru.",
    "Terms & conditions",
    "Terms tab on the product page. Cover the refund rules and what buyers must know. Press Enter for a new line.",
  ),
  "game.howTo": f(
    "Cara top up",
    "Langkah singkat untuk pembeli di halaman produk. Tulis satu langkah per baris.",
    "How to top up",
    "Short steps for buyers on the product page. Write one step per line.",
  ),
  "game.status": f(
    "Status",
    "Hanya game Aktif yang tampil di toko.",
    "Status",
    "Only Active games appear in the store.",
  ),
  "game.sortOrder": f(
    "Urutan",
    "Dipakai di CMS dan Terlaris. Daftar game di toko urut abjad.",
    "Order",
    "Used in the CMS and Best sellers. Store game lists are alphabetical.",
  ),
  "game.cover": f("Sampul", "Gambar utama game.", "Cover", "The game's main picture."),
  "game.icon": f("Ikon", "Logo kecil game.", "Icon", "The game's small logo."),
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
  "sku.weeklyLimit": f(
    "Batas beli per minggu",
    "Maks pembelian per akun dan per ID game. Reset Minggu 00.00 WIB, pembeli wajib masuk. 0 = tanpa batas.",
    "Weekly purchase limit",
    "Max purchases per account and per game ID. Resets Sunday 00:00 WIB, sign-in required. 0 = no limit.",
  ),
  "sku.allowBelowCost": f(
    "Boleh di bawah modal",
    "Untuk promo yang sengaja rugi. Guard rugi tidak menolak harga atau menonaktifkan SKU ini.",
    "Allow below cost",
    "For intentional loss-leading promos. The loss guard will not reject the price or deactivate this SKU.",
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
    "Dipakai di CMS. Di toko, nominal urut dari harga termurah.",
    "Order",
    "Used in the CMS. The store lists items from the lowest price.",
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
  "accountField.label": f(
    "Label",
    "Label yang dilihat pembeli di checkout, mis. User ID.",
    "Label",
    "Label the buyer sees at checkout, e.g. User ID.",
  ),
  "accountField.type": f(
    "Tipe",
    "Teks = huruf dan angka. Angka = hanya angka. Pilihan = daftar yang Anda isi di Opsi.",
    "Type",
    "Text = letters and digits. Number = digits only. Choice = the list you enter in Options.",
  ),
  "accountField.regex": f(
    "Pola validasi",
    "Opsional. Contoh: ^\\d{6,12}$ untuk 6–12 digit.",
    "Validation pattern",
    "Optional. Example: ^\\d{6,12}$ for 6–12 digits.",
  ),
  "accountField.placeholder": f(
    "Contoh isian",
    "Contoh samar di dalam kolom, mis. 123456789. Hilang saat pembeli mengetik.",
    "Placeholder",
    "Faint example inside the input, e.g. 123456789. It disappears once the buyer types.",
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
    "Label kecil berwarna di atas judul, mis. Promo minggu ini.",
    "Small label",
    "Small coloured label above the title, e.g. This week's promo.",
  ),
  "banner.title": f(
    "Judul (sebelum aksen)",
    "Bagian judul sebelum kata aksen.",
    "Title (before accent)",
    "Title part before the accent word.",
  ),
  "banner.accent": f(
    "Kata aksen",
    "Satu frasa yang tampil berwarna aksen.",
    "Accent word",
    "One phrase shown in the accent colour.",
  ),
  "banner.after": f(
    "Judul (sesudah aksen)",
    "Bagian judul sesudah kata aksen.",
    "Title (after accent)",
    "Title part after the accent word.",
  ),
  "banner.cta": f(
    "Teks tombol",
    "Tulisan di tombol banner, mis. Top up sekarang. Buat singkat, 2–3 kata.",
    "Button text",
    "Text on the banner button, e.g. Top up now. Keep it short, 2–3 words.",
  ),
  "banner.href": f(
    "Tujuan tombol",
    "Path di toko tanpa bahasa, mis. /topup/arena-legends.",
    "Button target",
    "Store path without language, e.g. /topup/arena-legends.",
  ),
  "banner.big": f(
    "Angka besar",
    "Tampil samar di kanan bawah banner. Maks 8 karakter, mis. -20% atau 2×. Kosongkan bila gambar sudah ramai.",
    "Large figure",
    "Shown faintly at the bottom right of the banner. Up to 8 characters, e.g. -20% or 2×. Leave empty if the image is already busy.",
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
    "Latar banner. Tanpa gambar, banner memakai pola polos.",
    "Background image",
    "Banner background. Without an image the banner uses a plain pattern.",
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

  // Keamanan & jejak pesanan (D-076, D-077)
  "security.lastSeen": f(
    "Terakhir",
    "Waktu kejadian terakhir (WIB).",
    "Last seen",
    "Time of the last occurrence (WIB).",
  ),
  "security.type": f("Jenis", "Jenis kejadian.", "Type", "Kind of event."),
  "security.severity": f(
    "Tingkat",
    "Seberapa serius kejadian ini.",
    "Severity",
    "How serious the event is.",
  ),
  "security.ip": f(
    "Alamat IP",
    "Asal permintaan. Satu IP bisa dipakai banyak orang (misalnya jaringan seluler).",
    "IP address",
    "Where the request came from. Many people can share one IP (e.g. mobile networks).",
  ),
  "security.path": f(
    "Sasaran",
    "Halaman atau layanan yang dituju.",
    "Target",
    "Page or service that was targeted.",
  ),
  "security.count": f(
    "Jumlah",
    "Banyaknya percobaan yang sama dalam satu jam.",
    "Count",
    "Number of identical attempts within one hour.",
  ),
  "security.detail": f(
    "Keterangan",
    "Keterangan tambahan. Nama akun disamarkan.",
    "Detail",
    "Extra detail. Account names are masked.",
  ),
  "security.period": f("Periode", "Rentang waktu kejadian.", "Period", "Time range of the events."),
  "trail.createdAt": f("Waktu", "Waktu kejadian (WIB).", "Time", "Time of the event (WIB)."),
  "trail.invoice": f("Invoice", "Nomor pesanan.", "Invoice", "Order number."),
  "trail.type": f(
    "Kejadian",
    "Apa yang terjadi pada pesanan.",
    "Event",
    "What happened to the order.",
  ),
  "trail.status": f(
    "Status sesudahnya",
    "Status pesanan setelah kejadian ini.",
    "Status after",
    "Order status after this event.",
  ),
  "trail.total": f("Total", "Total pesanan.", "Total", "Order total."),
  "trail.actor": f(
    "Pelaku",
    "Siapa atau apa yang menyebabkan kejadian ini.",
    "Actor",
    "Who or what caused this event.",
  ),
  "trail.seal": f(
    "Segel",
    "Apakah baris ini masih sama seperti saat dicatat.",
    "Seal",
    "Whether this row is still the same as when it was recorded.",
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

  // Permintaan refund
  "refund.status": f(
    "Status refund",
    "Tahap pengajuan saat ini.",
    "Refund status",
    "Current stage of the request.",
  ),
  "refund.reason": f(
    "Alasan",
    "Alasan yang dipilih pembeli.",
    "Reason",
    "Reason chosen by the buyer.",
  ),
  "refund.destination": f(
    "Dana kembali ke",
    "Pemilik akun ke saldo, pembeli tanpa akun ke bank / e-wallet.",
    "Refund to",
    "Account holders get balance, guests get a bank / e-wallet transfer.",
  ),
  "refund.amount": f(
    "Nominal",
    "Total pesanan yang dikembalikan.",
    "Amount",
    "Order total to be returned.",
  ),
  "refund.createdAt": f(
    "Diajukan",
    "Waktu pengajuan masuk.",
    "Requested at",
    "When the request came in.",
  ),
  "refund.note": f(
    "Keterangan pembeli",
    "Penjelasan dari pembeli.",
    "Buyer's details",
    "Explanation from the buyer.",
  ),
  "refund.evidence": f(
    "Foto bukti",
    "Gambar yang dikirim pembeli.",
    "Photo evidence",
    "Image sent by the buyer.",
  ),
  "refund.buyer": f(
    "Akun pembeli",
    "Akun yang memesan, bila ada.",
    "Buyer account",
    "Account that placed the order, if any.",
  ),
  "refund.payoutChannel": f(
    "Bank / e-wallet",
    "Tujuan transfer yang diisi pembeli.",
    "Bank / e-wallet",
    "Transfer target entered by the buyer.",
  ),
  "refund.payoutNumber": f(
    "Nomor rekening",
    "Nomor lengkap hanya terlihat oleh Finance dan Owner.",
    "Account number",
    "Only Finance and Owner see the full number.",
  ),
  "refund.payoutName": f(
    "Nama pemilik",
    "Nama pemilik rekening / e-wallet.",
    "Account holder",
    "Name on the account.",
  ),
  "refund.reviewNote": f(
    "Catatan keputusan",
    "Tampil ke pembeli.",
    "Decision note",
    "Shown to the buyer.",
  ),
  "refund.reviewedBy": f(
    "Diputuskan oleh",
    "Admin yang memutuskan dan waktunya.",
    "Decided by",
    "Admin who decided, and when.",
  ),
  "refund.refundedAt": f(
    "Dana dikembalikan",
    "Admin yang memproses dan waktunya.",
    "Refunded",
    "Admin who processed it, and when.",
  ),
  "refund.paidAt": f(
    "Dibayar",
    "Waktu pembayaran diterima.",
    "Paid at",
    "When the payment arrived.",
  ),
  "refund.completedAt": f(
    "Selesai",
    "Waktu item terkirim.",
    "Completed at",
    "When the item was delivered.",
  ),
  "refund.supplierStatus": f(
    "Status pengiriman",
    "Hasil terakhir dari supplier atau antrean manual.",
    "Delivery status",
    "Latest result from the supplier or manual queue.",
  ),
  "refund.supplierRef": f(
    "SN / referensi",
    "Nomor seri atau pesan dari supplier.",
    "SN / reference",
    "Serial number or message from the supplier.",
  ),

  // Supplier & pemetaan
  "supplier.code": f(
    "Kode supplier",
    "Identitas unik supplier, huruf besar.",
    "Supplier code",
    "Unique uppercase supplier code.",
  ),
  "supplier.name": f(
    "Nama supplier",
    "Nama penyedia stok produk.",
    "Supplier name",
    "Product supplier name.",
  ),
  "supplier.adapter": f(
    "Adapter",
    "Driver integrasi server untuk supplier ini.",
    "Adapter",
    "Server integration adapter for this supplier.",
  ),
  "supplier.secretRef": f(
    "Ref rahasia",
    "Nama variabel environment kredensial (bukan isi rahasianya).",
    "Secret ref",
    "Environment variable name holding credentials (never raw value).",
  ),
  "supplier.balance": f(
    "Saldo deposit",
    "Saldo deposit saat ini di supplier.",
    "Deposit balance",
    "Current deposit balance at supplier.",
  ),
  "supplier.lowBalanceThreshold": f(
    "Batas saldo rendah",
    "Peringatan muncul jika saldo di bawah nominal ini.",
    "Low balance threshold",
    "Alert triggers when balance drops below this amount.",
  ),
  "supplier.skusCount": f(
    "Jumlah SKU",
    "Banyaknya SKU yang dipetakan ke supplier ini.",
    "SKUs count",
    "Number of SKUs mapped to this supplier.",
  ),
  "supplier.active": f(
    "Aktif",
    "Supplier nonaktif tidak dipilih saat pengiriman.",
    "Active",
    "Inactive suppliers are skipped during fulfillment.",
  ),
  "skuSupplier.skuId": f(
    "Produk / SKU",
    "SKU di toko yang dihubungkan.",
    "Product / SKU",
    "Store SKU to map.",
  ),
  "skuSupplier.supplierId": f(
    "Supplier",
    "Supplier penyedia item.",
    "Supplier",
    "Fulfillment supplier.",
  ),
  "skuSupplier.supplierCode": f(
    "Kode di supplier",
    "Kode produk milik supplier.",
    "Supplier SKU code",
    "Product code at supplier side.",
  ),
  "skuSupplier.costPrice": f(
    "Harga modal",
    "Modal beli terbaru dari supplier.",
    "Cost price",
    "Latest buy cost from supplier.",
  ),
  "skuSupplier.priority": f(
    "Prioritas",
    "1 = utama, 2+ = cadangan.",
    "Priority",
    "1 = primary, 2+ = backup.",
  ),
  "skuSupplier.syncedAt": f(
    "Sinkron terakhir",
    "Waktu terakhir harga/saldo disinkron.",
    "Last synced",
    "Last sync timestamp.",
  ),

  // Pelanggan, dompet & reseller (Batch 07)
  "customer.name": f("Nama", "Nama akun pelanggan.", "Name", "Customer account name."),
  "customer.email": f("Email", "Alamat email akun pelanggan.", "Email", "Customer email address."),
  "customer.phone": f("WhatsApp", "Nomor kontak pelanggan.", "WhatsApp", "Customer phone number."),
  "customer.tier": f(
    "Tier",
    "Tier harga aktif pelanggan.",
    "Tier",
    "Customer active pricing tier.",
  ),
  "customer.balance": f(
    "Saldo",
    "Saldo dompet akun pelanggan.",
    "Balance",
    "Customer wallet balance.",
  ),
  "customer.points": f(
    "Poin",
    "Saldo poin tersedia pelanggan.",
    "Points",
    "Customer available points.",
  ),
  "customer.orders": f("Pesanan", "Jumlah pesanan pelanggan.", "Orders", "Customer order count."),

  // Kode promo (Batch 08)
  "promoCode.code": f(
    "Kode",
    "Huruf kapital & angka tanpa spasi.",
    "Code",
    "Uppercase code without spaces.",
  ),
  "promoCode.description": f(
    "Deskripsi",
    "Satu kalimat di kartu promo. Tidak perlu mengulang nilai diskon atau minimal belanja karena sudah tampil sendiri.",
    "Description",
    "One sentence on the promo card. No need to repeat the discount or minimum spend; those are shown automatically.",
  ),
  "promoCode.type": f(
    "Tipe diskon",
    "Persentase = potongan mengikuti harga, mis. 10%. Nominal tetap = potongan Rupiah yang sama, mis. Rp5.000.",
    "Discount type",
    "Percentage = the discount follows the price, e.g. 10%. Flat = the same Rupiah amount every time, e.g. Rp5,000.",
  ),
  "promoCode.value": f(
    "Nilai diskon",
    "Tipe persen: isi 10 untuk 10%. Tipe rupiah: isi nominalnya, mis. 5000.",
    "Discount value",
    "Percent type: enter 10 for 10%. Rupiah type: enter the amount, e.g. 5000.",
  ),
  "promoCode.maxDiscount": f(
    "Maksimal diskon",
    "Batas potongan dalam Rupiah (0 = tanpa batas).",
    "Max discount",
    "Discount cap in Rupiah (0 = uncapped).",
  ),
  "promoCode.minSubtotal": f(
    "Minimal transaksi",
    "Minimal subtotal item sebelum diskon (0 = bebas).",
    "Minimum spend",
    "Minimum item subtotal before discount (0 = none).",
  ),
  "promoCode.quotaTotal": f(
    "Kuota total",
    "Total penggunaan seluruh toko (0 = tanpa batas).",
    "Total quota",
    "Store-wide usage limit (0 = unlimited).",
  ),
  "promoCode.quotaUsed": f("Terpakai", "Jumlah klaim saat ini.", "Used", "Current claim count."),
  "promoCode.quotaPerUser": f(
    "Batas per pengguna",
    "Maksimal klaim per akun / WhatsApp (0 = bebas).",
    "Limit per user",
    "Max uses per account / WhatsApp (0 = unlimited).",
  ),
  "promoCode.startsAt": f(
    "Mulai tayang",
    "Kosongkan bila langsung berlaku.",
    "Starts at",
    "Leave empty to start immediately.",
  ),
  "promoCode.endsAt": f(
    "Berakhir pada",
    "Kosongkan bila tanpa batas waktu.",
    "Ends at",
    "Leave empty for no expiry.",
  ),
  "promoCode.showStock": f(
    "Tampilkan sisa stok",
    "Pembeli melihat sisa dan total kuota di kartu promo. Perlu kuota total lebih dari 0.",
    "Show stock left",
    "Buyers see the remaining and total quota on the promo card. Needs a total quota above 0.",
  ),
  "promoCode.showCountdown": f(
    "Tampilkan hitung mundur",
    "Pembeli melihat hitung mundur ke waktu berakhir. Perlu tanggal Berakhir pada.",
    "Show countdown",
    "Buyers see a countdown to the end time. Needs an Ends at date.",
  ),
  "promoCode.image": f(
    "Gambar",
    "Gambar yang menarik perhatian di kartu promo.",
    "Image",
    "The eye-catching picture on the promo card.",
  ),
  "promoCode.removeImage": f(
    "Hapus gambar",
    "Aktifkan lalu simpan untuk kembali ke sampul game.",
    "Remove image",
    "Turn on and save to go back to game covers.",
  ),
  "promoCode.isPublic": f(
    "Tampil di checkout",
    "Tampilkan sebagai saran kode di toko & halaman promo.",
    "Show at checkout",
    "Display as public suggestion in store & promo page.",
  ),
  "promoCode.newUserOnly": f(
    "Hanya transaksi pertama",
    "Berlaku hanya jika belum pernah checkout sukses.",
    "First order only",
    "Valid only with no prior paid order.",
  ),
  "promoCode.allowWithFlashSale": f(
    "Gabung flash sale",
    "Boleh dipakai untuk item flash sale.",
    "Stack with flash sale",
    "Allow combining with flash sale prices.",
  ),
  "promoCode.active": f(
    "Status",
    "Nonaktif = kode langsung ditolak di checkout dan kartunya hilang dari toko.",
    "Status",
    "Inactive = the code is rejected at checkout and its card disappears from the store.",
  ),
  "promoCode.scopeGames": f(
    "Batas game",
    "Pilih game tertentu atau kosongkan untuk semua.",
    "Game scope",
    "Pick specific games or leave empty for all.",
  ),
  "promoCode.scopeCategories": f(
    "Batas kategori",
    "Kosongkan untuk semua kategori.",
    "Category scope",
    "Leave empty for all categories.",
  ),
  "promoCode.scopeMethods": f(
    "Batas metode bayar",
    "Kosongkan untuk semua metode.",
    "Payment method scope",
    "Leave empty for all methods.",
  ),
  "promoCode.scopeTiers": f(
    "Batas tier",
    "Kosongkan untuk semua tier.",
    "Tier scope",
    "Leave empty for all tiers.",
  ),

  // Flash sale (Batch 08)
  "flashSale.title": f(
    "Judul promo",
    "Nama kampanye flash sale.",
    "Campaign title",
    "Flash sale campaign name.",
  ),
  "flashSale.skuId": f(
    "SKU target",
    "Item yang diberi harga flash sale.",
    "Target SKU",
    "Item to discount during flash sale.",
  ),
  "flashSale.price": f(
    "Harga flash sale",
    "Harga jual khusus selama kampanye.",
    "Flash price",
    "Promotional selling price during campaign.",
  ),
  "flashSale.quota": f(
    "Kuota flash",
    "Batas unit yang dijual dengan harga flash.",
    "Flash quota",
    "Stock cap sold at flash price.",
  ),
  "flashSale.sold": f(
    "Terjual",
    "Unit terjual / terpesan saat ini.",
    "Sold",
    "Units sold or reserved so far.",
  ),
  "flashSale.startsAt": f(
    "Mulai",
    "Waktu harga flash mulai berlaku (WIB).",
    "Starts at",
    "When the flash price starts (WIB).",
  ),
  "flashSale.endsAt": f(
    "Berakhir",
    "Waktu harga kembali normal (WIB). Hitung mundur di toko mengikuti waktu ini.",
    "Ends at",
    "When prices return to normal (WIB). The store countdown follows this time.",
  ),
  "flashSale.allowPromo": f(
    "Boleh gabung kode promo",
    "Izinkan kode promo yang mendukung flash sale.",
    "Allow promo code",
    "Allow promo codes that stack with flash sale.",
  ),
  "flashSale.active": f(
    "Status",
    "Nonaktif = harga kembali normal walau jadwal belum selesai.",
    "Status",
    "Inactive = prices return to normal even if the schedule has not ended.",
  ),

  // Pengumuman (Batch 08)
  "announcement.text": f(
    "Teks pengumuman",
    "Ditampilkan di bar atas beranda.",
    "Announcement text",
    "Displayed in the top bar on home.",
  ),
  "announcement.href": f(
    "Tautan tujuan",
    "Halaman yang dibuka saat pengumuman diklik, mis. /promo. Kosongkan bila tidak perlu tautan.",
    "Target link",
    "Page opened when the announcement is clicked, e.g. /promo. Leave empty for no link.",
  ),
  "announcement.tone": f(
    "Warna aksen",
    "Nada garis tepi pengumuman.",
    "Accent tone",
    "Left border highlight tone.",
  ),
  "announcement.sortOrder": f(
    "Urutan",
    "Angka kecil tampil lebih dulu.",
    "Sort order",
    "Lower numbers show first.",
  ),
  "announcement.active": f("Status", "Aktif atau nonaktif.", "Status", "Active or inactive."),
  "announcement.startsAt": f(
    "Mulai",
    "Waktu mulai tampil (WIB). Kosongkan untuk tampil segera.",
    "Starts at",
    "When it starts showing (WIB). Leave empty to show right away.",
  ),
  "announcement.endsAt": f(
    "Berakhir",
    "Waktu berhenti tampil (WIB). Kosongkan untuk tanpa batas.",
    "Ends at",
    "When it stops showing (WIB). Leave empty for no end.",
  ),

  // Halaman statis & FAQ (Batch 08)
  "cmsPage.slug": f(
    "Slug URL",
    "Contoh: about, terms, privacy.",
    "URL slug",
    "Example: about, terms, privacy.",
  ),
  "cmsPage.title": f(
    "Judul halaman",
    "Judul H1 di halaman toko.",
    "Page title",
    "H1 heading on storefront.",
  ),
  "cmsPage.body": f(
    "Isi halaman",
    "Pisahkan paragraf dengan baris baru.",
    "Page content",
    "Separate paragraphs with new lines.",
  ),
  "cmsPage.metaDesc": f(
    "Deskripsi meta",
    "Ringkasan SEO singkat (opsional).",
    "Meta description",
    "Short SEO summary (optional).",
  ),
  "cmsPage.status": f(
    "Status",
    "Aktif = tayang di toko.",
    "Status",
    "Active = published in store.",
  ),
  "cmsPage.sortOrder": f(
    "Urutan",
    "Angka kecil tampil lebih dulu.",
    "Sort order",
    "Smaller numbers appear first.",
  ),

  "faq.category": f(
    "Topik",
    "Contoh: order, wallet, promo.",
    "Topic",
    "Example: order, wallet, promo.",
  ),
  "faq.question": f(
    "Pertanyaan",
    "Tampil sebagai judul akordeon.",
    "Question",
    "Accordion heading text.",
  ),
  "faq.answer": f("Jawaban", "Penjelasan untuk pembeli.", "Answer", "Helpful answer for buyers."),
  "faq.sortOrder": f(
    "Urutan",
    "Angka kecil tampil lebih dulu.",
    "Sort order",
    "Lower numbers appear first.",
  ),
  "faq.active": f(
    "Status",
    "Aktif = tampil di halaman bantuan.",
    "Status",
    "Active = shown on help page.",
  ),

  "searchAlias.gameId": f(
    "Game",
    "Produk tujuan saat kata kunci dicari.",
    "Game",
    "Target product when alias is searched.",
  ),
  "searchAlias.alias": f(
    "Alias / singkatan",
    "Contoh: mlbb, ff, gi, valo.",
    "Alias / shorthand",
    "Example: mlbb, ff, gi, valo.",
  ),

  "notificationTemplate.event": f(
    "Event",
    "Pemicu notifikasi otomatis.",
    "Event",
    "Automatic notification trigger.",
  ),
  "notificationTemplate.channel": f(
    "Kanal",
    "WhatsApp, Email, atau In-App.",
    "Channel",
    "WhatsApp, Email, or In-App.",
  ),
  "notificationTemplate.name": f(
    "Nama template",
    "Nama pengingat internal di CMS.",
    "Template name",
    "Internal template label in CMS.",
  ),
  "notificationTemplate.subject": f(
    "Subjek",
    "Judul untuk Email dan In-App. Mendukung variabel {invoice}, {game}, dll.",
    "Subject",
    "Title for Email and In-App. Supports variables like {invoice}, {game}.",
  ),
  "notificationTemplate.body": f(
    "Isi pesan",
    "Variabel: {invoice}, {nickname}, {game}, {item}, {total}, {payUrl}, {serial}, {status}, {amount}, {balance}.",
    "Message body",
    "Variables: {invoice}, {nickname}, {game}, {item}, {total}, {payUrl}, {serial}, {status}, {amount}, {balance}.",
  ),
  "notificationTemplate.active": f(
    "Status",
    "Nonaktifkan bila tidak ingin mengirim ke kanal ini.",
    "Status",
    "Turn off to stop sending on this channel.",
  ),

  "review.orderInvoice": f(
    "Invoice",
    "Nomor pesanan terkait.",
    "Invoice",
    "Related order invoice.",
  ),
  "review.game": f("Game", "Produk yang diulas.", "Game", "Reviewed game."),
  "review.authorMask": f(
    "Penulis",
    "Nama atau nomor disamarkan di toko.",
    "Author",
    "Masked name or phone.",
  ),
  "review.rating": f("Rating", "Nilai bintang 1–5.", "Rating", "1–5 star score."),
  "review.comment": f("Komentar", "Ulasan pembeli.", "Comment", "Buyer feedback."),
  "review.hidden": f(
    "Sembunyikan dari toko",
    "Jika aktif, ulasan dikecualikan dari halaman produk & agregat rating.",
    "Hide from store",
    "When checked, excluded from product page & rating average.",
  ),
  "review.reply": f(
    "Balasan resmi CMS",
    "Tampil di bawah ulasan pembeli.",
    "Official reply",
    "Shown below the buyer's review.",
  ),

  "blacklist.kind": f(
    "Jenis blokir",
    "Pilih nomor WhatsApp, email, ID akun game, atau IP.",
    "Block type",
    "Choose WhatsApp number, email, game ID, or IP address.",
  ),
  "blacklist.value": f(
    "Nilai yang diblokir",
    "Nomor HP dinormalisasi otomatis (mis. +62 812…); ID game dicocokkan persis.",
    "Blocked value",
    "Phone numbers normalize automatically (e.g. +62 812…); game IDs match case-insensitively.",
  ),
  "blacklist.reason": f(
    "Alasan",
    "Catatan internal alasan pemblokiran.",
    "Reason",
    "Internal note explaining why this entry is blocked.",
  ),
  "blacklist.active": f(
    "Status",
    "Hanya entri aktif yang menolak checkout.",
    "Status",
    "Only active entries reject checkout.",
  ),

  // Ikon & tag kartu nominal (D-046), keluarga region (D-047)
  "icon.preset": f(
    "Ikon bawaan",
    "Otomatis memilih gambar dari nama nominal dan game. Dipakai bila tidak ada PNG unggahan.",
    "Built-in icon",
    "Automatic picks the image from the item and game names. Used when no PNG is uploaded.",
  ),
  "icon.image": f(
    "PNG ikon (opsional)",
    "Mengganti ikon bawaan. Kosongkan bila ikon bawaan sudah cocok.",
    "Icon PNG (optional)",
    "Replaces the built-in icon. Leave empty if the built-in icon fits.",
  ),
  "sku.image": f(
    "Gambar nominal (opsional)",
    "Khusus nominal ini. Bila kosong, kartu memakai gambar dari Grup SKU atau gambar otomatis.",
    "Item image (optional)",
    "For this item only. When empty, the card uses the SKU group image or the automatic one.",
  ),
  "sku.tag": f(
    "Tag kartu",
    "Label kecil di pojok kartu nominal, mis. Hemat, Populer, Bonus. Kosongkan bila tidak perlu.",
    "Card tag",
    "Small label on the item card corner, e.g. Value, Popular, Bonus. Leave empty if not needed.",
  ),
  "game.regionGroup": f(
    "Grup region",
    "Isi kunci yang sama untuk varian region satu game (mis. mlbb untuk MLBB Indonesia & MLBB Malaysia). Di toko tampil sebagai satu kartu; pembeli memilih region di halaman top up.",
    "Region group",
    "Use the same key for region variants of one game (e.g. mlbb for MLBB Indonesia & MLBB Malaysia). The store shows them as one card; buyers pick the region on the top up page.",
  ),

  // Pop up info — Kategori & Grup nominal (Batch 12B, D-041)
  "notice.active": f(
    "Tampilkan pop up",
    "Nyalakan agar pop up muncul ke pembeli. Matikan untuk menyembunyikan tanpa menghapus isi.",
    "Show pop up",
    "Turn on to show the pop up to buyers. Turn off to hide it without deleting the content.",
  ),
  "notice.title": f(
    "Judul pop up",
    "Judul singkat, mis. Mohon dibaca!",
    "Pop up title",
    "Short title, e.g. Please read!",
  ),
  "notice.body": f(
    "Isi pop up",
    "Teks info. Tekan Enter untuk paragraf atau poin baru.",
    "Pop up text",
    "Info text. Press Enter for a new paragraph or point.",
  ),
  "notice.image": f(
    "Gambar (opsional)",
    "Gambar penjelas, mis. tangkapan layar cara cek ID.",
    "Image (optional)",
    "An explanatory picture, e.g. a screenshot showing how to find the ID.",
  ),

  // Artikel (Batch 12B)
  "article.title": f(
    "Judul",
    "Judul artikel di kartu dan halaman.",
    "Title",
    "Article title on the card and page.",
  ),
  "article.slug": f(
    "Slug",
    "Alamat artikel: /articles/slug. Huruf kecil dan tanda hubung.",
    "Slug",
    "Article address: /articles/slug. Lowercase and hyphens.",
  ),
  "article.tag": f(
    "Label",
    "Label kecil di atas gambar, mis. MLBB atau EVENT.",
    "Label",
    "Small label above the image, e.g. MLBB or EVENT.",
  ),
  "article.gameId": f(
    "Game terkait",
    "Tombol top up di artikel mengarah ke game ini. Kosongkan untuk artikel umum.",
    "Related game",
    "The article's top up button opens this game. Leave empty for general articles.",
  ),
  "article.status": f(
    "Status",
    "Hanya artikel Aktif yang tampil di toko.",
    "Status",
    "Only Active articles appear in the store.",
  ),
  "article.publishedAt": f(
    "Terbit",
    "Waktu tayang (WIB). Kosongkan untuk terbit sekarang; waktu mendatang = dijadwalkan.",
    "Published",
    "Publish time (WIB). Leave empty to publish now; a future time schedules it.",
  ),
  "article.image": f("Gambar", "Gambar utama artikel.", "Image", "The article's main picture."),
  "article.excerpt": f(
    "Ringkasan",
    "Satu-dua kalimat di bawah judul.",
    "Excerpt",
    "One or two sentences below the title.",
  ),
  "article.body": f("Isi", "Isi lengkap artikel.", "Body", "Full article text."),

  // Poin pengguna (Batch 12B)
  "points.earned": f(
    "Didapat",
    "Total poin dari pesanan sukses.",
    "Earned",
    "Total points from successful orders.",
  ),
  "points.used": f(
    "Dipakai",
    "Poin yang ditukar, dikurangi pengembalian dari order batal.",
    "Used",
    "Points redeemed, net of returns from cancelled orders.",
  ),
  "points.expired": f("Kedaluwarsa", "Poin yang hangus.", "Expired", "Points that expired."),
  "points.remaining": f("Sisa", "Saldo poin saat ini.", "Remaining", "Current points balance."),

  // Redeem promo (Batch 12B)
  "redemption.promo": f("Kode promo", "Kode yang dipakai.", "Promo code", "Code used."),
  "redemption.buyer": f(
    "Pembeli",
    "Nama akun dan email pesanan.",
    "Buyer",
    "Account name and order email.",
  ),
  "redemption.discount": f(
    "Diskon",
    "Potongan dari kode ini.",
    "Discount",
    "Discount from this code.",
  ),
  "redemption.status": f(
    "Status redeem",
    "Dipesan saat order dibuat, Terpakai saat dibayar, Dilepas bila batal.",
    "Redemption status",
    "Reserved when the order is created, Used when paid, Released if cancelled.",
  ),
  "redemption.createdAt": f("Waktu", "Waktu kode dipakai.", "Time", "When the code was used."),
  "storeSetting.resellerMode": f(
    "Mode pengajuan Reseller",
    "Bayar biaya aktivasi: level naik setelah pembayaran masuk. Ditinjau admin: menunggu persetujuan.",
    "Reseller application mode",
    "Paid activation: level goes up once payment arrives. Reviewed by admin: waits for approval.",
  ),
  "storeSetting.resellerActivationFee": f(
    "Biaya aktivasi Reseller",
    "Dibayar sekali saat mendaftar jadi Reseller.",
    "Reseller activation fee",
    "Paid once when applying to become a Reseller.",
  ),
  "storeSetting.csRefundThreshold": f(
    "Batas refund oleh CS",
    "Refund ke saldo di atas nominal ini harus lewat Finance atau Owner.",
    "CS refund limit",
    "Refunds to balance above this amount must go through Finance or the Owner.",
  ),
  "storeSetting.autoRefundFailed": f(
    "Refund otomatis saat pesanan gagal",
    "Dana langsung kembali ke saldo. Hanya untuk pembeli yang punya akun.",
    "Automatic refund for failed orders",
    "Money goes straight back to the balance. Only for buyers with an account.",
  ),
  "storeSetting.pointsRedeemMaxPct": f(
    "Maksimal bayar dengan poin",
    "Bagian terbesar dari total pesanan yang boleh dibayar dengan poin.",
    "Maximum paid with points",
    "The largest share of an order total that can be paid with points.",
  ),
  "storeSetting.pointsEarnEnabled": f(
    "Pembeli mendapat poin",
    "Poin masuk saat pesanan sukses.",
    "Buyers earn points",
    "Points are added when an order succeeds.",
  ),
  "storeSetting.fraudNewAccountThreshold": f(
    "Batas pesanan besar akun baru",
    "Pesanan akun baru di atas nominal ini ditahan untuk diperiksa.",
    "Large order limit for new accounts",
    "Orders from new accounts above this amount are held for review.",
  ),
  "storeSetting.homeTrustMinTransactions": f(
    "Transaksi minimal untuk blok Fakta",
    "Blok Fakta di beranda baru tampil setelah jumlah transaksi sukses ini tercapai.",
    "Minimum orders for the Facts block",
    "The Facts block on the home page appears only after this many successful orders.",
  ),
  "storeSetting.storeEffect": f(
    "Efek musiman",
    "Animasi hiasan di seluruh halaman toko. Otomatis mati untuk pembeli yang mematikan animasi di perangkatnya.",
    "Seasonal effect",
    "Decorative animation across the store. Automatically off for buyers who turned off animations on their device.",
  ),
  "storeSetting.storeEffectUntil": f(
    "Matikan efek setelah tanggal",
    "Kosongkan bila efek dimatikan sendiri.",
    "Turn the effect off after",
    "Leave empty to turn the effect off yourself.",
  ),
  "contentSetting.homeSeo": f(
    "Teks SEO beranda",
    "Paragraf di bagian bawah beranda, dibaca mesin pencari.",
    "Home SEO text",
    "Paragraph at the bottom of the home page, read by search engines.",
  ),
  "contentSetting.footerNote": f(
    "Catatan footer",
    "Kalimat singkat di bagian paling bawah toko.",
    "Footer note",
    "Short sentence at the very bottom of the store.",
  ),
  "contentSetting.csWhatsapp": f(
    "WhatsApp CS",
    "Nomor yang dihubungi pembeli, dengan kode negara. Contoh: 6281234567890.",
    "Customer support WhatsApp",
    "Number buyers contact, with country code. Example: 6281234567890.",
  ),
  "contentSetting.csEmail": f(
    "Email CS",
    "Ditampilkan di halaman Kontak dan Bantuan.",
    "Customer support email",
    "Shown on the Contact and Help pages.",
  ),
  "contentSetting.csHours": f(
    "Jam operasional",
    "Ditampilkan di sebelah kontak CS.",
    "Operating hours",
    "Shown next to the support contacts.",
  ),
} as const satisfies Record<string, Entry>;

export type FieldKey = keyof typeof FIELDS;

export function fieldLabel(key: FieldKey, locale: Locale): string {
  return FIELDS[key].label[contentLocale(locale)];
}

export function fieldHelp(key: FieldKey, locale: Locale): string {
  return FIELDS[key].help[contentLocale(locale)];
}
