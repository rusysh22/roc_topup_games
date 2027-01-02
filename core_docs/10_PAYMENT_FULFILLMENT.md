# 10 — Pembayaran & Pengiriman (Payment & Fulfillment)

Penyedia belum dipilih (lihat `13_DECISIONS_AND_OPEN_ITEMS.md` OI-01, OI-02). Kode dibangun dengan **adapter**, sehingga mengganti penyedia tidak mengubah domain. Agent **tidak boleh mengarang endpoint/field API**: implementasi adapter nyata hanya dari dokumentasi resmi yang diberikan/diverifikasi, dan diuji di sandbox.

## 1. Payment gateway

### 1.1 Kandidat (untuk diputuskan pemilik)

| Kandidat | Catatan untuk evaluasi |
|---|---|
| Xendit | Pernah dipakai di proyek `roc_wp_product_digital`; QRIS, VA, e-wallet, retail |
| Midtrans | Umum di Indonesia; Core API untuk tampilan pembayaran sendiri |
| Tripay / Duitku | Populer di toko top up, biaya rendah; cek legalitas & SLA |

Kriteria: berlisensi BI, API "headless" (kita menampilkan QR/VA sendiri), sandbox lengkap, webhook bertanda tangan, biaya per metode, settlement time.

### 1.2 Kontrak adapter

```ts
interface PaymentGateway {
  code: string;
  createCharge(input: {
    orderId: string; invoice: string; amount: bigint; method: string;
    expiresAt: Date; customer: { phone: string; email?: string; name?: string };
  }): Promise<ChargeResult>; // { gatewayRef, qrString?, vaNumber?, deeplink?, payCode?, expiresAt }
  getStatus(gatewayRef: string): Promise<{ status: "PENDING"|"PAID"|"EXPIRED"|"FAILED"; paidAmount?: bigint; paidAt?: Date }>;
  verifyWebhook(rawBody: Buffer, headers: Headers): Promise<VerifiedEvent | null>; // null = tolak (401)
  refund?(gatewayRef: string, amount: bigint): Promise<RefundResult>;   // opsional
}
```

Adapter `SANDBOX_FAKE` (lokal) mensimulasikan bayar lewat tombol di halaman order **hanya saat `NODE_ENV !== 'production'`**, ditandai jelas "MODE UJI".

### 1.3 Aturan

- Order dibuat → `Payment(PENDING)` → panggil `createCharge` **di luar** transaksi DB (simpan order dulu, lalu charge, lalu update `gatewayRef`). Bila charge gagal → order `CANCELLED` dengan pesan "Metode ini sedang gangguan, pilih metode lain".
- Webhook: balas 2xx < 2 detik; proses berat via job.
- Nominal dibayar ≠ total → `ON_HOLD` + peringatan. Nominal yang diterima disimpan di `Payment.paidAmount` (D-075).
- Pembayaran setelah pesanan ditutup: member → saldo; tamu → peringatan untuk refund manual.
- Sebelum kedaluwarsa, gateway ditanya dulu; bila tidak menjawab, pesanan ditahan paling lama 30 menit.
- Job rekonsiliasi tiap 5 menit: order `AWAITING_PAYMENT` berusia > 2 menit → `getStatus`.
- Pembayaran dengan **saldo**: tanpa gateway; debit `WalletEntry(PURCHASE)` + `Order=PAID` dalam satu transaksi.
- Isi saldo: order khusus tipe `TOPUP_BALANCE`, saat `PAID` → `WalletEntry(TOPUP)`.

## 2. Supplier H2H (fulfillment)

### 2.1 Kandidat

Digiflazz, VIP Reseller, Apigames, atau supplier lain — diputuskan pemilik. Evaluasi: cakupan game & cek ID, harga modal, callback bertanda tangan, endpoint cek status, sandbox/dev mode.

### 2.2 Kontrak adapter

```ts
interface Supplier {
  code: string;
  listProducts(): Promise<SupplierProduct[]>;            // untuk sinkron harga modal & wizard impor SKU
  checkAccount?(game: string, account: Record<string,string>): Promise<{ ok: boolean; nickname?: string }>;
  purchase(input: { ref: string; supplierCode: string; account: Record<string,string> }): Promise<PurchaseResult>;
  // PurchaseResult: { status: "PENDING"|"SUCCESS"|"FAILED"; supplierRef?; serial?; errorKind?: "TEMPORARY"|"FINAL"|"BALANCE"|"INVALID_TARGET"; message? }
  getStatus(ref: string): Promise<PurchaseResult>;
  verifyCallback(rawBody: Buffer, headers: Headers): Promise<SupplierEvent | null>;
  getBalance(): Promise<bigint>;
}
```

`ref` = `OrderLine.id` + nomor percobaan → idempotent di sisi supplier.

### 2.3 Alur job `fulfill(orderLineId)`

1. Lock line; bila sudah `SUCCESS` → selesai (idempotent).
2. Pilih `SkuSupplier` aktif prioritas tertinggi.
3. `purchase()`:
   - `SUCCESS` → simpan serial, `Fulfillment=SUCCESS`, bila semua line sukses → `Order=SUCCESS`, kredit poin, notifikasi.
   - `PENDING` → tunggu callback; job `checkStatus` dijadwalkan 2, 5, 15, 30 menit.
   - `TEMPORARY` → retry backoff 30 dtk / 2 mnt / 10 mnt.
   - `BALANCE` → alert owner, coba supplier cadangan (fase 2) atau tunda sampai saldo diisi.
   - `INVALID_TARGET` / `FINAL` → `FAILED` → refund otomatis ke saldo (bila setting aktif & pembeli punya akun/OTP) atau "Perlu tindakan".
4. Setiap langkah menulis `OrderEvent`.

**Gangguan internal (database, server):** tugas pengiriman diulang setelah 15 detik, 1, 4, dan 9 menit. Pesanan lunas yang tetap tidak bergerak 10 menit dijalankan lagi oleh job `recover-orders` (tiap 5 menit). Keduanya tidak membeli dobel karena percobaan yang masih berjalan dikenali (D-075).

**Proses ulang / ganti supplier:** bila percobaan terakhir masih berjalan, statusnya dicek dulu ke supplier. Masih diproses → tidak dibeli lagi. Bila supplier membatalkan setelah sukses, pesanan tidak diubah dan muncul alert `SUPPLIER_REVERSED`.

### 2.3a JosJis Topup (D-057)

- Adapter `JOSJIS`, kredensial `SUPPLIER_JOSJIS_API_KEY`, webhook `/api/webhooks/supplier/JOSJIS` (`X-Signature` = HMAC-SHA256 body mentah dengan API key).
- `supplierCode` = `product_id` (angka). Field akun: zona/server → `zone_id`, sisanya → `user_id`.
- Pesanan yang pasti tidak dibuat (kunci salah, IP ditolak, 429, perawatan, produk tutup) → `TEMPORARY`; saldo kurang → `BALANCE`; `refunded`/`canceled` → `FINAL`.
- Timeout, 5xx, dan kode tak dikenal → `PENDING`, lalu dipastikan lewat webhook atau `/status`.

### 2.3b Lapakgaming (D-058)

- Adapter `LAPAKGAMING`, kredensial `SUPPLIER_LAPAKGAMING_SECRET_KEY`; `SUPPLIER_LAPAKGAMING_ENV=development` memakai server uji mereka.
- `supplierCode` = `product_code`; akhiran negara (mis. `-ph`) menentukan `country_code`. Zona/server → `additional_id`, kolom ketiga → `additional_information`.
- Callback `/api/webhooks/supplier/LAPAKGAMING` hanya pemicu; status diambil ulang lewat `/order_status`.
- Harga: `/all-products` sekali sehari untuk mengetahui kategori, lalu `/product` per kategori. Denominasi bebas belum didukung.

### 2.4 Sinkron harga

Cron tiap 30 menit `listProducts()` → update `costPrice`. SKU mode markup dihitung ulang. Bila `costPrice > price(tier mana pun)` → SKU nonaktif + alert. Riwayat perubahan harga disimpan. Satu supplier yang gagal disinkronkan memunculkan alert `SUPPLIER_SYNC_FAILED` dan tidak menghentikan supplier lain.

## 3. Refund

| Jenis | Siapa | Efek |
|---|---|---|
| Ke saldo (otomatis) | Sistem saat gagal final | `WalletEntry(REFUND)` unik per order, `Order=REFUNDED` |
| Ke saldo (manual) | Ops / CS ≤ ambang / Finance | Sama, dengan alasan wajib + audit |
| Ke rekening / e-wallet | Finance | Dicatat (bukti transfer diunggah), tidak menyentuh saldo |
| Via gateway | Finance (bila adapter mendukung) | `refund()` + catat |

**Nominal (D-075).** Refund senilai uang yang diterima. Bila gateway tidak menyebut nominalnya, refund ke saldo ditolak dan Finance menyelesaikannya secara manual.

**Pengajuan pembeli (D-068).** `RefundRequest` (satu per order): `REQUESTED → REVIEWING → REFUNDED` (saldo) atau `REQUESTED → REVIEWING → APPROVED → REFUNDED` (transfer, bukti wajib); `REJECTED` beralasan dan bisa dibuka lagi. Uang dan status order hanya berubah lewat `settleRefundTx`; `SUCCESS → REFUNDED` hanya dari jalur ini. Selama `APPROVED`, kirim ulang dan tandai sukses ditolak.

## 4. Rekonsiliasi harian (CMS wizard)

1. Pilih tanggal.
2. Tarik daftar transaksi gateway (laporan/CSV impor bila API tidak ada) dan transaksi supplier.
3. Tampilkan 3 kolom: Gateway ↔ Order ↔ Supplier; baris cocok disembunyikan default.
4. Kategori selisih: dibayar tanpa order, order sukses tanpa transaksi supplier, beda nominal, sukses di supplier tapi gagal di kita.
5. Ekspor CSV + tandai "sudah ditinjau" (audit).
