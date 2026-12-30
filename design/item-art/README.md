# Gambar nominal 3D

Sumber semua gambar di `apps/web/src/assets/items/<tema>/`. Buatan sendiri, bukan aset resmi game.

- `scene.js`: bentuk token, warna tema (`TH`), dan sembilan wadah (`S`).
- `run.cjs`: render ke WebP transparan 320×240.

Cara render ulang (butuh paket `three` di folder ini: `npm install --no-save three`):

    node design/item-art/run.cjs <akar repo> <folder hasil> all
    node design/item-art/run.cjs <akar repo> <folder hasil> vp,uc

Tema baru: tambah entri di `TH`, render, salin foldernya ke `assets/items/`, lalu daftarkan di
`apps/web/src/lib/item-theme.ts` dan `apps/web/src/assets/items/index.ts`.
