# Nyatet.

Catatan keuangan pribadi untuk Android dan browser. Aplikasi multi-halaman: HTML, CSS, JavaScript, tanpa framework, dibungkus Capacitor untuk Android dan juga bisa dijalankan sebagai PWA.

## Fitur

- Saldo, pemasukan, pengeluaran, dan recap bulanan
- Tambah transaksi: pemasukan atau pengeluaran, kategori, nominal, tanggal, keterangan
- Riwayat: filter periode dan jenis, pencarian, daftar per hari
- Laporan: donut chart per kategori, arus kas 6 bulan, rincian kategori
- Cetak: laporan siap cetak atau PDF, dialog native di APK, window.print di browser
- Profil: nama tampilan, statistik, mode gelap dan terang, tombol kembali (tekan 2x di Android)
- Backup dan pulihkan data dari file JSON, dari Documents, atau dari snapshot terakhir
- Kunci Pengaturan: PIN 6 digit untuk membuka halaman Profil, plus fingerprint atau face di Android

## Menjalankan di browser

Buka `index.html` langsung di browser, atau serve folder ini dengan server biasa. Mode demo berjalan sebagai PWA: bisa "diinstall" dan offline.

## Membangun APK

Butuh Node 20 atau baru, JDK 21 (Temurin), Android SDK (platform-tools, platforms;android-35, build-tools;35.0.0). Set `ANDROID_HOME` (mis. `~/Android/Sdk`) dan `JAVA_HOME` ke JDK 21.

Debug:

```bash
npm install
npm run build:apk
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`

Release (ditandatangani):

```bash
cd android && ./gradlew assembleRelease bundleRelease
```

Output: `app/build/outputs/apk/release/Nyatet-<versionName>.apk` dan `app/build/outputs/apk/release/bundle/release/app-release.aab`

### Signing

`android/keystore.properties` dan `android/nyatet-release.jks` tidak di-commit (ada di `.gitignore`). Backup keduanya di tempat aman.

## Sideloading (install APK manual)

APK yang didistribusikan di luar Google Play akan memicu scan Google Play Protect. Ini normal dan diharapkan. Pilihan:

1. Terima scan (paling aman) — tap "Scan", biasanya 2-5 detik, lalu install normal
2. Nonaktifkan Play Protect sementara (hanya untuk testing sendiri) — Settings, Play Protect, toggle off "Scan", lalu re-enable
3. ADB install (lebih cepat) — `adb install -r app-debug.apk` via USB
4. Google Play Console (untuk distribusi ke orang lain) — $25 one-time, internal testing track, install tanpa scan

## CI (GitHub Actions)

Workflow `.github/workflows/android.yml` berjalan otomatis di setiap push ke `main`: install deps, sync Capacitor, `assembleDebug`, APK diunduh sebagai artifact.

Saat push tag `v*`, APK/AAB release ditandatangani bila secret sudah di-set: `NYATET_KEYSTORE_BASE64`, `NYATET_KEYSTORE_PASSWORD`, `NYATET_KEY_ALIAS`, `NYATET_KEY_PASSWORD`. Hasilnya otomatis dilampirkan ke GitHub Release beserta `SHA256SUMS.txt`.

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

- `index.html`, `tambah.html`, `riwayat.html`, `laporan.html`, `profil.html` — halaman aplikasi
- `assets/` — CSS, JS bersama, ikon SVG, banner SVG
- `assets/js/capacitor.js` — bootstrap native (status bar, tombol back, PDF print)
- `manifest.json`, `sw.js`, `icons/` — PWA (GitHub Pages)
- `android/` — proyek Android native (Capacitor)
- `www/` — hasil copy aset web (`npm run build:web`, di-gitignore)

## Keamanan data

Data transaksi disimpan di `localStorage` (kunci `dataKeuanganElegan`), format sama dengan versi sebelumnya.

- Setiap write menyimpan snapshot terakhir 10 transaksi. Di Android, snapshot disimpan lewat Capacitor Filesystem di direktori `DATA`; di PWA, lewat IndexedDB.
- Jika data lokal rusak, Nyatet menyimpan nilai mentah di kunci terpisah, memblokir tulis, dan menawarkan pulihkan dari snapshot terakhir. Data tidak otomatis dihapus.
- Data di-validate ulang pada setiap jalur pulihkan: snapshot, backup Documents, dan file JSON yang diimpor.
- Record dengan `desc` yang hilang atau kategori tidak dikenal akan diperbaiki otomatis (desc menjadi kategori, kategori menjadi "Lainnya"); data yang tidak bisa diperbaiki tetap dianggap rusak.
- Reset seluruh data menghapus transaksi, tetapi snapshot data sebelum reset tetap disimpan; Profil juga menampilkan daftar snapshot (tanggal + jumlah transaksi) yang bisa dipulihkan.
- Backup Documents tidak ditimpa bila sudah ada; saat data korup, export berisi nilai mentah (bukan `[]`).

## Kunci Pengaturan

Fitur ini bersifat opt-in. Aktifkan lewat "Kunci Pengaturan" di halaman Profil, pilih PIN 6 digit dua kali. PIN tidak disimpan; yang tersimpan hanya hash PBKDF2 (salted SHA-256) dengan salt acak per perangkat.

- Di Android, tombol "Buka dengan biometrik" tersedia jika perangkat mendukung Face ID, Touch ID, atau fingerprint. PIN tetap menjadi alternatif.
- PWA: hanya PIN.
- Setelah 5 kesalahan PIN (counter kesalahan juga disimpan, jadi reload tidak meresetnya), ada jeda 30 detik (tersimpan di localStorage).
- Mematikan kunci atau mengubah PIN memerlukan PIN yang benar.
- "Lupa PIN?" memakai kode pemulihan (ditampilkan sekali saat PIN baru diatur, atau setelah unlock untuk PIN yang sudah ada). Kode hanya disimpan sebagai hash; menyimpannya harus dikonfirmasi lewat checkbox sebelum kode disimpan.
- Halaman kembali ke lock (overlay muncul lagi) saat halaman dipakai lagi dari background (visibilitychange) atau saat aplikasi kembali ke foreground di Android. Ini UI lock, bukan enkripsi.

## Lisensi

[GNU General Public License v3.0](LICENSE) — source code terbuka; bila Anda mendistribusikan versi modifikasi (termasuk APK-nya), Anda wajib melampirkan source code versi tersebut dengan lisensi yang sama.

Third-party licenses: lihat [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
