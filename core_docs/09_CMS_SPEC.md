# 09 — CMS Spec: Rusydani Diamond Back Office

CMS memakai **pola yang sama dengan `roc_tax` (SerenTax)**: shell gaya Odoo (beranda modul berupa ikon, navbar, sidebar lipat), dan semua layar CRUD dibangun dari kerangka standar **ListPage / FormPage / Wizard** + `Combobox`. Tujuannya: admin baru langsung paham, dan setiap fitur baru "tinggal stel" (deklarasi kolom, field, filter) tanpa mendesain layar dari nol.

Rute: `/[locale]/cms/...`. Bahasa ID/EN. Tema dark default, light opsional (toggle disimpan per pengguna).

## 1. Shell

```
┌ Navbar ──────────────────────────────────────────────────────────────┐
│ ▦  RD CMS  ›  Pesanan  ›  INV-26121100042      🔍 Cmd+K   ID|EN  ◐  Ana ▾│
├──────────┬───────────────────────────────────────────────────────────┤
│ Sidebar  │  Control panel: [Baru] [Breadcrumb]   [Cari + facet] [⋮]  │
│ (lipat)  │  ───────────────────────────────────────────────────────  │
│ Pesanan  │  Konten (ListPage / FormPage / Dashboard)                 │
│  Semua   │                                                           │
│  Perlu   │                                                           │
│  tindakan│                                                           │
│  Manual  │                                                           │
│ ...      │                                                           │
└──────────┴───────────────────────────────────────────────────────────┘
```

- **Beranda modul** (`/cms`): grid ikon modul (persegi bersudut, ikon garis + label + angka badge mis. "12 perlu tindakan"). Hanya modul yang diizinkan peran pengguna.
- **Navbar**: tombol grid (kembali ke beranda modul), breadcrumb, command palette (Cmd/Ctrl+K: cari order/invoice/nomor WA/menu), bahasa, tema, profil.
- **Sidebar** (D-072): semua modul dan menunya tampil sekaligus sesuai izin peran. Tiap modul bisa ditutup/dibuka (tersimpan di browser), ada tombol sembunyikan/tampilkan semua dan kotak cari (Enter membuka hasil pertama). Lipat ke ikon di desktop, drawer di mobile dengan isi yang sama.
- Registry modul tunggal `components/layout/modules.ts` (sama seperti roc_tax): `id, label, hint, icon, accent, href, items, permission`.

## 2. Kerangka view standar

### 2.1 ListPage

Deklaratif, satu komponen untuk semua daftar:

```ts
<ListPage
  resource="orders"
  columns={[
    { key: "invoice", label: t.invoice, mono: true },
    { key: "createdAt", label: t.date, format: "datetime" },
    { key: "product", label: t.product },
    { key: "status", label: t.status, badge: "orderStatus" },
    { key: "total", label: t.total, format: "idr", aggregate: "sum" },
  ]}
  facets={["status", "paymentMethod", "game", "supplier", "dateRange"]}
  groupBy={["status", "game", "paymentMethod", "day"]}
  presets={[needsActionPreset, todayPreset]}
  rowActions={standardActions({ view: true, export: true })}
  bulkActions={[retryFulfillment, refundToBalance]}
/>
```

Fitur bawaan: pencarian + facet filter (chip persegi di search bar), filter dinamis, group-by dengan subtotal, pilih banyak + aksi massal, ekspor CSV (aman formula), state filter tersimpan di URL, **50 baris per halaman**, header & footer total sticky, body scroll dalam area terbatas, total **tebal**.

### 2.2 FormPage

Struktur tetap untuk setiap record:
1. **Header**: judul record, badge status, tombol aksi utama (mis. "Proses ulang", "Refund ke saldo"), menu ⚙ aksi sekunder, pager record (‹ 3/120 ›).
2. **Status bar** (gaya Odoo): langkah status kanan atas, status aktif tersorot hijau.
3. **Tabs** pengelompokan section.
4. **Section**: judul + intro singkat + field (2 kolom desktop) / **line table** untuk data berulang.
5. **Chatter / Log** di bawah atau kanan: catatan internal, perubahan field otomatis (audit), lampiran (bukti screenshot).

Mode baca → klik "Edit" → Simpan / Buang. Peringatan saat meninggalkan form yang belum disimpan.

### 2.3 Wizard

Untuk proses multi-langkah: impor SKU dari supplier, buat flash sale, refund manual, rekonsiliasi. Langkah bernomor persegi, tombol Kembali/Lanjut, ringkasan sebelum konfirmasi.

### 2.4 Kanban

Tambahan dari roc_tax: dipakai untuk **Antrean Manual** (kolom per status, drag kartu, kartu menampilkan invoice, game, umur order, SLA tersisa berwarna peach bila < 24 jam).

### 2.5 Aturan field (dari roc_tax `14_UI_STANDARDS.md`)

- Setiap field lewat `<FormField field="model.field">`, key wajib ada di `i18n/fields.ts` dengan label + teks bantuan ID/EN. Tooltip ⓘ menampilkan bantuan fungsional, lalu "Nama teknis: model.field".
- Tidak ada `<select>` mentah: `Combobox` (cari) untuk satu pilihan, `MultiCombobox` untuk banyak.
- Field wajib: `*` merah peach di luar `<label>`.
- Setiap enum tampil lewat registry kode `i18n/codes.ts` (`<CodeBadge domain code />`) — tidak ada nama teknis di UI.
- Uang: input Rupiah dengan pemisah ribuan, disimpan integer.
- Field bilingual (nama produk, deskripsi, S&K): tab kecil `ID | EN` di dalam field; indikator "Belum diterjemahkan".

### 2.6 Fondasi tampilan (D-072)

Layar CMS tidak membuat kotak, judul, tabel, atau isian sendiri. Pakai:

| Kebutuhan | Komponen |
|---|---|
| Pembungkus, judul, tombol kembali | `CmsPage`, `PageHeader`, `BackLink` (`components/cms/page.tsx`) |
| Kotak isi, angka ringkas, daftar label–nilai | `Panel`, `StatGrid` + `StatTile`, `DetailList` |
| Tabel di luar ListPage | `DataTable` (`data-table.tsx`) |
| Isian di dalam FormPage | `fields.tsx` dengan `width`: `number`, `money`, `date`, `select`, `full` |
| Isian di luar FormPage | `LabeledField` + `inputCls()` (`control.ts`) |
| Setujui/tolak | `ReviewDecision` |
| Loading pindah halaman | `loading.tsx` berisi `export { default } from "@/components/cms/cms-loading"` di tiap folder yang punya anak (D-074) |

- Lebar: form maks 960px, halaman detail maks 1240px, daftar dan laporan selebar layar. Kotak angka 200px, uang/tanggal 240px, pilihan 360px; di HP selebar layar.
- Tabel mengikuti lebar wadahnya, bukan lebar layar: di wadah sempit tiap baris menjadi kartu berlabel. Halaman tidak boleh bergeser ke samping di lebar 320px ke atas.
- Di HP tombol Edit/Simpan/Lanjut menempel di bawah layar; tinggi isian 44px dan teksnya 16px (iOS tidak memperbesar halaman).

### 2.7 Data pelanggan (D-072)

- Bukti kirim dan bukti refund (`proofs/`, `refunds/`) hanya lewat `mediaUrl()`: tautan bertanda tangan, berlaku 2–3 jam, tidak di-cache.
- Nomor HP di log audit disimpan terenkripsi; peran tanpa `orders.viewFullPhone` melihat kontak tersamar.
- Unduhan CSV berisi data pelanggan atau keuangan dicatat di log audit. Resource ekspor baru yang berisi data tersebut wajib didaftarkan di `AUDITED`.

## 3. Warna CMS

Palet sama dengan storefront, dipakai lebih hemat:

| Makna | Warna | Contoh |
|---|---|---|
| Aksi utama, sukses, aktif | Hijau neon `--volt` | Simpan, Setujui, status Selesai |
| Bahaya, gagal, diskon | Peach `--peach` | Hapus, Refund, status Gagal, SLA hampir habis |
| Menunggu / diproses | Putih `--bone` + titik berdenyut | Menunggu bayar, Diproses |
| Netral / arsip / kedaluwarsa | Abu `--fog` | Draft, Nonaktif, Kedaluwarsa |

Mode light: latar `#F6F7F4`, permukaan putih, teks `#0A0B0A`; hijau aksi diganti `#0E9F48` (kontras di putih), peach `#D9432F`.

## 4. Modul & menu

| Modul | Menu | Isi utama |
|---|---|---|
| **Dashboard** | Ringkasan | KPI hari ini (omzet, laba kotor, order sukses/gagal, rata-rata waktu kirim), grafik 30 hari, saldo per supplier, alert aktif, top produk |
| **Pesanan** | Semua pesanan · Perlu tindakan · Antrean manual (Kanban) · Refund · Isi saldo | List + form order: data pembeli, item & harga terkunci, pembayaran, fulfillment (request/response supplier tersamar), timeline, chatter. Aksi: proses ulang, ganti supplier, tandai sukses manual (wajib bukti), refund ke saldo, refund manual, tahan/lepas |
| **Katalog** | Game · Kategori · Produk/SKU · Daftar harga · Skema input akun · Alias pencarian | Game: nama ID/EN, slug, publisher, cover, ikon, banner, region, jenis pengiriman, S&K & cara top up (rich text ID/EN), SEO. SKU: nama, sub-kategori, ikon item, jumlah + bonus, supplier mapping (utama + cadangan), harga modal, mode harga (manual/markup), harga per tier, flag terlaris, aktif, stok. Skema input: field (label ID/EN, tipe, regex, opsi server, gambar petunjuk), dukungan cek ID |
| **Supplier** | Penyedia · Pemetaan SKU · Saldo & mutasi · Log API | Konfigurasi adapter (kredensial lewat referensi env/secret, bukan nilai mentah), tombol "Sinkron harga", wizard impor SKU, ambang alert saldo |
| **Pembayaran** | Metode · Gateway · Transaksi · Rekonsiliasi | Metode: nama, grup, logo, biaya tetap + persen, penanggung biaya, min/maks, masa berlaku, urutan, aktif. Rekonsiliasi: wizard pilih tanggal → tabel gateway vs order → selisih |
| **Pelanggan** | Pengguna · Tier · Mutasi saldo · Mutasi poin · Reseller · Blacklist | Form pengguna: profil, tier, saldo (ledger read-only + penyesuaian manual dengan alasan wajib & persetujuan), ID game tersimpan, riwayat order, sesi |
| **Promosi** | Kode promo · Flash sale · Banner · Pengumuman | Kode promo dengan semua batasan §7.7 PRD, pemakaian real-time. Flash sale: wizard pilih SKU, harga, kuota, periode. Banner: gambar desktop & mobile, link, periode, urutan (drag) |
| **Konten** | Halaman · FAQ · Teks SEO beranda · Template notifikasi · Footer | Rich text ID/EN, pratinjau, jadwal tayang. Template WA/email dengan variabel `{invoice}`, `{nickname}`, uji kirim |
| **Ulasan** | Semua ulasan | Moderasi: tampil/sembunyikan, balas |
| **Laporan** | Penjualan · Laba per produk · Per metode bayar · Per supplier · Kinerja antrean manual | Filter periode, group-by, ekspor CSV |
| **Analitik** | Analitik web | Pengunjung, halaman dilihat, corong datang → produk → pesanan → bayar, halaman terpopuler, asal, perangkat, jam ramai (D-077) |
| **Keamanan** | Ringkasan · Riwayat serangan · Keutuhan data · Jejak pesanan & pembayaran | Percobaan serangan per jenis dan IP, login CMS, hasil cek segel + tombol "Periksa sekarang", jejak semua pesanan dengan keadaan segelnya. Semua hanya baca (D-076, D-077) |
| **Pengaturan** | Umum · Pengguna CMS & peran · Keamanan · Log audit · Integrasi | Nama toko, kontak CS, jam operasional, aturan poin, aturan fraud, batas order, masa berlaku default. Peran & izin dirender dari `policy.ts` |

## 5. Peran & izin

| Izin | Owner | Admin Ops | CS | Finance | Konten |
|---|:-:|:-:|:-:|:-:|:-:|
| Lihat dashboard | ✓ | ✓ | ✓ | ✓ | – |
| Lihat pesanan | ✓ | ✓ | ✓ | ✓ | – |
| Lihat nomor WA lengkap | ✓ | ✓ | ✓ | – | – |
| Proses ulang / ganti supplier | ✓ | ✓ | – | – | – |
| Tandai sukses manual | ✓ | ✓ | – | – | – |
| Refund ke saldo | ✓ | ✓ | ✓ (≤ ambang) | ✓ | – |
| Refund manual ke rekening | ✓ | – | – | ✓ | – |
| Penyesuaian saldo manual | ✓ (setujui) | ajukan | – | ajukan | – |
| Kelola katalog & harga | ✓ | ✓ | – | – | – |
| Kelola supplier & gateway | ✓ | – | – | – | – |
| Kelola promo & banner | ✓ | ✓ | – | – | ✓ |
| Kelola konten & FAQ | ✓ | – | – | – | ✓ |
| Laporan & rekonsiliasi | ✓ | – | – | ✓ | – |
| Pengguna CMS & peran | ✓ | – | – | – | – |
| Log audit, jejak pesanan & pembayaran | ✓ | – | – | ✓ | – |
| Analitik web | ✓ | ✓ | – | – | – |
| Keamanan & keutuhan data | ✓ | – | – | – | – |

Semua pengguna CMS wajib 2FA. Aksi uang (refund, penyesuaian saldo, tandai sukses) tercatat di audit append-only dengan alasan wajib.

## 6. Registry kode (label tampilan)

| Domain | Kode | ID | EN | Warna |
|---|---|---|---|---|
| orderStatus | `AWAITING_PAYMENT` | Menunggu bayar | Awaiting payment | putih + titik |
| orderStatus | `PAID` | Dibayar | Paid | putih |
| orderStatus | `PROCESSING` | Diproses | Processing | putih + titik |
| orderStatus | `MANUAL_QUEUE` | Antrean manual | Manual queue | putih |
| orderStatus | `ON_HOLD` | Ditahan (verifikasi) | On hold | peach |
| orderStatus | `SUCCESS` | Selesai | Completed | hijau |
| orderStatus | `FAILED` | Gagal | Failed | peach |
| orderStatus | `REFUNDED` | Dikembalikan | Refunded | abu |
| orderStatus | `EXPIRED` | Kedaluwarsa | Expired | abu |
| orderStatus | `CANCELLED` | Dibatalkan | Cancelled | abu |
| deliveryType | `AUTO` | Otomatis | Instant | hijau |
| deliveryType | `MANUAL` | Manual | Manual | putih |
| priceTier | `COMMON` / `RESELLER` | Common / Reseller | Common / Reseller | abu |

Setiap entri juga punya teks bantuan ID/EN; nama teknis hanya muncul di tooltip.

## 7. Dashboard

KPI tile (persegi, angka tebal `tabular-nums`, perbandingan vs kemarin dengan panah hijau/peach), grafik garis omzet 30 hari (satu warna hijau + garis abu periode lalu), tabel "Perlu tindakan" 10 teratas, kartu saldo supplier dengan bar ambang (peach bila di bawah ambang). Mengikuti skill `dataviz`: tanpa chart dekoratif, tanpa pie 3D.

## 8. Checklist fitur CMS baru

- [ ] Modul/menu terdaftar di `modules.ts` dengan izin.
- [ ] Field key di `fields.ts` (ID/EN label + bantuan).
- [ ] Enum di `codes.ts` (warna + label + bantuan).
- [ ] List via `ListPage` (50 baris, facet, group-by, ekspor). Form via `FormPage` (header, status bar, tabs, section, chatter).
- [ ] Izin dicek di server (route handler / server action), bukan hanya disembunyikan di UI.
- [ ] Aksi sensitif masuk audit log.
- [ ] Dibangun dari fondasi §2.6, dicek di 390px, 768px, dan 1440px.
- [ ] Unit test + E2E memakai label fungsional.
