# Nyatet.

Catatan keuangan pribadi — offline, berjalan di Android & browser.
Multi-halaman HTML + CSS + JavaScript, dibungkus menjadi APK Android dengan [Capacitor](https://capacitorjs.com).

## Fitur

- **Saldo & recap** — total saldo, pemasukan, pengeluaran bulan ini
- **Tambah transaksi** — pemasukan/pengeluaran, kategori, quick-amount buttons
- **Riwayat** — filter periode/jenis, pencarian, grouping per hari
- **Laporan** — donut chart per kategori, arus kas 6 bulan, rincian kategori
- **Cetak** — generate PDF laporan (native dialog di APK, window.print di browser)
- **Profil** — nama tampilan, statistik, cadangkan/pulihkan data (ke Documents), reset
- **Mode gelap/terang** — toggle manual, tersimpan lokal
- **Banner info** — slider otomatis dengan swipe
- **PWA** — bisa diinstall di browser, offline-capable
- **Backup otomatis** — data disimpan ke `Documents/nyatet-backup.json` (survives reinstall)
- **Ikon adaptif** — launcher, splash, favicon
- **Tombol back** — tekan 2× untuk keluar (Android)

## Demo web
Buka `index.html` langsung di browser, atau via GitHub Pages.
(Mode demo berjalan sebagai PWA: bisa "diinstall" dan offline.)

## Struktur halaman
- `index.html` — Beranda (saldo, menu, transaksi terakhir)
- `tambah.html` — Tambah catatan (form)
- `riwayat.html` — Riwayat transaksi (filter, search, cetak)
- `laporan.html` — Laporan (donut chart, bar chart, rincian kategori)
- `profil.html` — Profil (statistik, pengaturan, cadangan data)
- `assets/` — CSS, JS bersama, ikon SVG, banner SVG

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

## Sideloading (install APK manual)

APK yang didistribusikan di luar Google Play akan memicu **Google Play Protect** scan.
Ini normal dan diharapkan. Opsi:

1. **Terima scan** (paling aman) — tap "Scan" → biasanya 2–5 detik → install normal
2. **Nonaktifkan Play Protect sementara** (untuk testing sendiri) — Settings → Google → Play Protect → toggle off "Scan apps with Play Protect" → re-enable setelahnya
3. **ADB install** (lebih cepat) — `adb install -r app-debug.apk` via USB
4. **Google Play Console** (untuk distribusi ke orang lain) — $25 one-time, internal testing track → install tanpa scan

## CI (GitHub Actions)
Workflow `.github/workflows/android.yml` berjalan otomatis di setiap push ke `main`:
install deps → sync Capacitor → `assembleDebug` → APK diunggah sebagai artifact.

Saat push tag `v*`, APK/AAB release ditandatangani bila secret diset:
`NYATET_KEYSTORE_BASE64`, `NYATET_KEYSTORE_PASSWORD`, `NYATET_KEY_ALIAS`, `NYATET_KEY_PASSWORD`.
Hasilnya otomatis dilampirkan ke GitHub Release beserta `SHA256SUMS.txt`.

## Release checklist
1. Bump `versionCode` dan `versionName` di `android/app/build.gradle`
2. Bump `version` di `package.json`
3. Update `profil.html` version text (jika perlu)
4. `npm run sync` → `./gradlew assembleDebug` → test di perangkat
5. `git add -A && git commit -m "vX.Y.Z: ..."`
6. `git tag vX.Y.Z && git push origin main --tags`
7. Cek Actions tab → tunggu build hijau
8. Cek Releases → verifikasi APK/AAB/SHA256SUMS terlampir
9. (Opsional) Set secrets untuk signed release: `gh secret set NYATET_KEYSTORE_BASE64 -b "$(base64 -w0 android/nyatet-release.jks)"` + PASSWORD/ALIAS/KEY_PASSWORD

## Struktur
- `index.html`, `tambah.html`, `riwayat.html`, `laporan.html`, `profil.html` — multi-halaman web app
- `assets/` — CSS, JS bersama, ikon SVG, banner SVG
- `assets/js/capacitor.js` — bootstrap native (status bar, back button, PDF print)
- `manifest.json`, `sw.js`, `icons/` — PWA (GitHub Pages)
- `android/` — proyek Android native (Capacitor)
- `www/` — aset web hasil copy (`npm run build:web`, di-gitignore)

## Lisensi
[GNU General Public License v3.0](LICENSE) — source code terbuka; bila Anda
mendistribusikan versi modifikasi (termasuk APK-nya), Anda wajib melampirkan
source code versi tersebut dengan lisensi yang sama.

Third-party licenses: lihat [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
EOF
echo "README updated"