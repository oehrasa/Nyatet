# Nyatet.

Catatan keuangan pribadi — offline, berjalan di Android & browser.
Multi-halaman HTML + CSS + JavaScript, dibungkus menjadi APK Android dengan [Capacitor](https://capacitorjs.com).

## Fitur

- **Saldo & recap** — total saldo, pemasukan, pengeluaran bulan ini
- **Tambah transaksi** — pemasukan/pengeluaran, kategori, quick-amount buttons
- **Riwayat** — filter periode/jenis, pencarian, grouping per hari
- **Laporan** — donut chart per kategori, arus kas 6 bulan, rincian kategori
- **Cetak** — generate PDF laporan (native dialog di APK, window.print di browser)
- **Profil** — nama tampilan, statistik, cadangkan/pulihkan data (JSON), reset
- **Mode gelap/terang** — toggle manual, tersimpan lokal
- **Banner info** — slider otomatis dengan swipe
- **PWA** — bisa diinstall di browser, offline-capable
- **Ikon adaptif** — launcher, splash, favicon

## Demo web
Buka `index.html` langsung di browser, atau via GitHub Pages.
(Mode demo berjalan sebagai PWA: bisa "diinstall" dan offline.)

## Struktur halaman
- `index.html` — Beranda (saldo, menu, transaksi terakhir)
- `tambah.html` — Tambah catatan (form)
- `riwayat.html` — Riwayat transaksi (filter, search, cetak)
- `laporan.html` — Laporan (donut chart, bar chart, rincian kategori)
- `profil.html` — Profil (statistik, pengaturan, cadangan data)
- `assets/` — CSS, JS, ikon SVG, banner SVG

## Build APK

Debug:
```bash
npm install
npm run build:apk   # sync web assets + gradlew assembleDebug
```
Output: `android/app/build/outputs/apk/debug/app-debug.apk`

Release (ditandatangani):
```bash
cd android && ./gradlew assembleRelease bundleRelease
```
Output: `app/build/outputs/apk/release/Nyatet-<versionName>.apk` dan `app/build/outputs/bundle/release/app-release.aab`

Butuh: **Node 20+**, **JDK 21** (Temurin), Android SDK (platform-tools, platforms;android-35, build-tools;35.0.0).
Set `ANDROID_HOME` (mis. `~/Android/Sdk`) dan `JAVA_HOME` ke JDK 21.

### Signing
`android/keystore.properties` dan `android/nyatet-release.jks` **tidak di-commit**
(ada di `.gitignore`). Backup keduanya di tempat aman.

## CI (GitHub Actions)
Workflow `.github/workflows/android.yml` berjalan otomatis di setiap push ke `main`:
install deps → sync Capacitor → `assembleDebug` → APK diunggah sebagai artifact.

Saat push tag `v*`, APK/AAB release ditandatangani bila secret diset:
`NYATET_KEYSTORE_BASE64`, `NYATET_KEYSTORE_PASSWORD`, `NYATET_KEY_ALIAS`, `NYATET_KEY_PASSWORD`.
Hasilnya otomatis dilampirkan ke GitHub Release beserta `SHA256SUMS.txt`.

## Struktur
- `index.html`, `tambah.html`, `riwayat.html`, `laporan.html`, `profil.html` — multi-halaman web app
- `assets/` — CSS, JS bersama, ikon SVG, banner SVG
- `assets/js/capacitor.js` — bootstrap native (status bar, back button, print→PDF)
- `manifest.json`, `sw.js`, `icons/` — PWA (GitHub Pages)
- `android/` — proyek Android native (Capacitor)
- `www/` — aset web hasil copy (`npm run build:web`, di-gitignore)

## Lisensi
[GNU General Public License v3.0](LICENSE) — source code terbuka; bila Anda
mendistribusikan versi modifikasi (termasuk APK-nya), Anda wajib melampirkan
source code versi tersebut dengan lisensi yang sama.
EOF
echo "README updated"