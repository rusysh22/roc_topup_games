# Preview dashboard akun (HTML statis)

Replika **satu file HTML** dari dashboard akun pelanggan (Batch 01A) untuk dibagikan ke calon klien
sebagai link yang bisa langsung dibuka di browser, tanpa build, tanpa database, tanpa login.

- **Data:** sama dengan `apps/web/src/fixtures/account.ts` (DEMO, bukan data pelanggan). Label "Demo" tampil di atas.
- **Halaman** (hash route): `#ringkasan`, `#pesanan`, `#saldo`, `#poin`, `#id-game`, `#pengaturan`.
- **Interaktif:** filter status pesanan, pilih/isi nominal saldo (validasi min/maks), hapus ID game + Urungkan,
  dialog aktifkan 2FA (QR contoh + kode 6 digit), dialog buat PIN (tolak PIN lemah/beda), keluarkan sesi.
  Aksi yang butuh sistem asli hanya menampilkan toast "Mode demo".
- **Tampilan:** token literal dari `design/tokens.css` (dark, volt, peach, chamfer, Lexend, JetBrains Mono untuk kode), responsif desktop & HP, menghormati `prefers-reduced-motion`.
- **Bahasa:** Indonesia saja (pratinjau). Versi aplikasi asli tetap `/id` + `/en`.

## Cara buka / bagikan

- Lokal: buka `index.html` langsung di browser.
- Online: unggah file ini ke hosting statis apa pun (mis. Netlify Drop, GitHub Pages) atau artifact claude.ai yang di-share publik.

## Cek otomatis

```bash
cd design/preview-akun && node check.cjs   # butuh Playwright global; screenshot shot-*.png (di-ignore git)
```

Bukan pengganti aplikasi: produksi tetap memakai `apps/web` (Next.js). File ini tidak ikut build.
