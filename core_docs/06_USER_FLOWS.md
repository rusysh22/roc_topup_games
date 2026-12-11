# 06 — Alur Pengguna (User Flows)

Gambaran besar dari pengunjung pertama kali datang sampai item masuk ke akun game, termasuk jalur gagal. Diagram memakai Mermaid (render di GitHub / VS Code Markdown Preview Mermaid).

## 1. Peta besar (big picture)

```mermaid
flowchart LR
  subgraph Discover[Temukan]
    A[Masuk situs<br/>Beranda / Google / link promo] --> B{Tahu game-nya?}
    B -- ya --> C[Cari / klik kartu game]
    B -- tidak --> D[Telusuri kategori / Terlaris / Flash sale]
    D --> C
  end
  subgraph Checkout[Checkout 1 halaman]
    C --> E[1. Data akun + cek ID]
    E --> F[2. Pilih nominal]
    F --> G[3. Metode bayar]
    G --> H[4. Promo opsional]
    H --> I[5. Kontak WA]
    I --> J[Konfirmasi]
  end
  subgraph Pay[Bayar]
    J --> K[Order dibuat<br/>harga dikunci]
    K --> L[Halaman pembayaran<br/>QR / VA / e-wallet / retail]
    L --> M{Dibayar sebelum kedaluwarsa?}
    M -- tidak --> X[Kedaluwarsa<br/>Buat ulang 1 klik]
  end
  subgraph Deliver[Kirim]
    M -- ya --> N[Webhook gateway terverifikasi]
    N --> O{Jenis produk}
    O -- otomatis --> P[Kirim ke supplier H2H]
    O -- manual --> Q[Antrean manual CMS]
    P --> R{Hasil}
    R -- sukses --> S[Selesai + notifikasi]
    R -- gagal sementara --> P
    R -- gagal final --> T[Refund ke saldo / tindakan admin]
    Q --> S
  end
  S --> U[Ulasan · Beli lagi · Poin masuk]
```

## 2. Checkout detail (state di halaman produk)

```mermaid
stateDiagram-v2
  [*] --> Kosong
  Kosong --> IDDiisi: isi field akun
  IDDiisi --> MengecekID: semua field valid (debounce 600ms)
  MengecekID --> IDOk: supplier balas nickname
  MengecekID --> IDGagal: tidak ditemukan
  MengecekID --> IDTanpaCek: game tidak mendukung cek
  IDGagal --> IDDiisi: ubah input
  IDOk --> NominalDipilih
  IDTanpaCek --> NominalDipilih: centang konfirmasi
  NominalDipilih --> MetodeDipilih
  MetodeDipilih --> SiapBayar: WA valid
  SiapBayar --> Konfirmasi: klik Beli Sekarang
  Konfirmasi --> MembuatOrder: klik Bayar
  MembuatOrder --> [*]: redirect /order/[invoice]
  MembuatOrder --> SiapBayar: error (harga berubah / stok habis / promo habis)
```

Catatan:
- Langkah boleh diisi tidak berurutan (mis. pilih nominal dulu). Ringkasan menampilkan langkah yang belum lengkap.
- Bila harga berubah antara tampil dan klik Bayar, server menolak dengan kode `PRICE_CHANGED`; UI menampilkan harga baru dan meminta konfirmasi ulang.

## 3. Pembayaran & webhook

```mermaid
sequenceDiagram
  autonumber
  actor U as Pembeli
  participant W as Web (Next.js)
  participant DB as PostgreSQL
  participant PG as Payment Gateway
  participant Q as Job Queue
  participant S as Supplier H2H

  U->>W: POST /api/orders (idempotency-key)
  W->>DB: kunci harga, pesan kuota promo, buat Order + Payment(PENDING)
  W->>PG: create charge (QRIS/VA/e-wallet)
  PG-->>W: QR string / nomor VA / deeplink, expiry
  W-->>U: redirect /order/INV?t=token
  U->>PG: bayar di aplikasi bank/e-wallet
  PG->>W: webhook payment.paid (signature)
  W->>W: verifikasi signature + cocokkan nominal
  W->>DB: simpan WebhookEvent (unik), Payment=PAID, Order=PAID
  W->>Q: enqueue fulfill(orderId)
  W-->>PG: 200 OK (cepat, < 2 dtk)
  Q->>S: create transaction (ref = order line id)
  S-->>Q: pending / success / failed
  S->>W: callback status (signature)
  W->>DB: Fulfillment=SUCCESS, Order=SUCCESS, poin dikredit
  W-->>U: SSE update → layar sukses + WA/email
```

## 4. Jalur gagal & pemulihan

| Situasi | Deteksi | Yang dilihat pengguna | Tindakan sistem / admin |
|---|---|---|---|
| ID salah (game tanpa cek ID) | Supplier balas "invalid target" | "Gagal: ID tidak valid. Dana dikembalikan ke saldo." | Refund ke saldo otomatis |
| Supplier timeout | Tidak ada callback dalam 5 menit | Status "Diproses" tetap, catatan "Butuh waktu lebih lama" | Job cek status ke supplier; setelah 30 menit → antrean "Perlu tindakan" |
| Saldo supplier habis | Error kode saldo | "Diproses" | Alert ke owner (WA/email), SKU supplier itu dinonaktifkan, order menunggu top up saldo lalu retry |
| Webhook bayar terlambat | Pembeli sudah bayar tapi status masih menunggu | Tombol "Saya sudah bayar" → cek status ke gateway | Rekonsiliasi job tiap 5 menit menarik status order `AWAITING_PAYMENT` |
| Pembayaran setelah kedaluwarsa | Webhook paid untuk order `EXPIRED` | Status "Dibayar — sedang diverifikasi" | Masuk antrean "Perlu tindakan": proses atau refund ke saldo |
| Nominal bayar tidak cocok | Webhook nominal ≠ total order | – | Tandai `ON_HOLD`, alert Finance |
| Webhook ganda | Event id sudah ada | – | Diabaikan (idempotent), balas 200 |
| Order besar dari akun baru | Aturan fraud | "Sedang diverifikasi, maks 30 menit" | Admin setujui / tolak + refund |

## 5. Alur akun

```mermaid
flowchart TD
  A[Tamu checkout] -->|opsional| B[Daftar / Masuk]
  B --> C[Verifikasi email OTP]
  C --> D[Akun Member]
  D --> E[Simpan ID game]
  D --> F[Isi saldo via gateway]
  D --> G[Kumpulkan poin dari order sukses]
  D --> H{Ajukan Reseller?}
  H -->|bayar aktivasi / disetujui admin| I[Tier Reseller<br/>harga khusus, saldo tanpa biaya]
  F --> J[Bayar order pakai saldo<br/>instan, tanpa halaman bayar]
```

Bayar dengan saldo: order langsung `PAID` di transaksi DB yang sama dengan debit ledger saldo (atomik, `SELECT … FOR UPDATE` pada wallet).

## 6. Alur produk manual (contoh: Gift Skin)

```mermaid
flowchart LR
  A[Pembeli isi ID, nickname, nama hero & skin] --> B[Bayar]
  B --> C[Antrean Manual<br/>status: Menunggu]
  C --> D[Admin ambil tugas<br/>status: Dikerjakan · tambah pertemanan]
  D --> E[Hari ke-8–10<br/>kirim gift]
  E --> F[Admin tandai Selesai + bukti screenshot]
  D --> G[Masalah: unfollow / ganti nickname]
  G --> H[Status: Tertunda + catatan ke pembeli]
  H --> D
  F --> I[Notifikasi WA ke pembeli]
```

Pembeli melihat timeline status + catatan admin di halaman pesanan.

## 7. Alur admin harian (CMS)

1. Buka **Dashboard**: omzet hari ini, order per status, saldo supplier, alert.
2. **Perlu tindakan** (filter preset di Orders): gagal final, on hold, bayar setelah kedaluwarsa.
3. **Antrean manual** (Kanban): Menunggu → Dikerjakan → Tertunda → Selesai.
4. **Rekonsiliasi** harian: pembayaran gateway vs order vs transaksi supplier → selisih.
5. **Katalog**: sinkron harga modal, cek SKU yang otomatis nonaktif karena rugi.
6. **Promo & konten**: banner, flash sale minggu ini.
